import { app } from "../app/state.svelte";
import { noteIndex } from "../app/noteIndex.svelte";
import { saveAll } from "../editor/editors";
import { joinPath } from "../fs/path";
import { notify } from "../ui/notify.svelte";
import { workspace } from "../workspace/workspace.svelte";
import { setTaskMark } from "../vault/tasks";
import { inProject, projectFolder } from "../projects/folder";
import { linkTasks, moves, type Activity, type Link } from "../projects/automate";
import {
  mentions,
  numberTasks,
  projectTasks,
  readProjects,
  takenIds,
  type ProjectTask,
} from "../projects/projects";
import {
  pictureFolder,
  repoNote,
  repoPaths,
  type ReleaseInfo,
  type RepoInfo,
} from "../projects/repoNotes";
import { stateLabel, states } from "../projects/states";
import { gh, type Commit, type GitHubStatus, type Pull } from "./api";
import { web } from "./web";
import { hash } from "../planner/items";
import { syncApi } from "../sync/api";

/** A picture in a pull request's description: markdown, or an <img> tag. */
const HAS_PICTURE = /!\[[^\]]*\]\(|<img\s/i;

/**
 * Keeps GitHub and your notes in step, every five minutes while signed in:
 *
 * 1. a note per repository the app is installed on, with its main details;
 * 2. for repositories linked to a project: pull requests, their commits and pictures,
 *    and the commits on every branch;
 * 3. ids for new project tasks (LIF-8), and tasks moved to the state their pull
 *    requests and commits ask for (Settings → GitHub → Task states).
 *
 * What it read is kept per computer in .lifehq/github.json (not synced); which events
 * already moved a task is kept in .lifehq/github-tasks.json (synced), so a task you move
 * back yourself stays where you put it.
 */
const CACHE = ".lifehq/github.json";
const LEDGER = ".lifehq/github-tasks.json";
const EVERY = 5 * 60_000;

interface RepoCache {
  pulls: Pull[];
  /** Commit messages of each pull request, as of its last update. */
  pullCommits: Record<number, { updated: string; messages: string[] }>;
  branches: Record<string, string>;
  commits: Commit[];
  release: ReleaseInfo | null;
  releaseFor: string;
  polled: string;
  /** Each pull request's description when its pictures were saved, hashed. */
  pictures: Record<number, string>;
}

interface Readme {
  html: string;
  /** The last push when it was read: it can't have changed since. */
  pushed: string;
}

interface Mover {
  id: string;
  name: string;
}

/** This computer's name, as Settings → Sync shows it. */
async function computerName(): Promise<string> {
  try {
    return (await syncApi.overview()).deviceName || "Another computer";
  } catch {
    return "Another computer";
  }
}

const blank = (): RepoCache => ({
  pulls: [],
  pullCommits: {},
  branches: {},
  commits: [],
  release: null,
  releaseFor: "",
  polled: "",
  pictures: {},
});

interface Cache {
  version: 1;
  repos: RepoInfo[];
  byRepo: Record<string, RepoCache>;
  synced: string;
  readmes: Record<string, Readme>;
}

const EMPTY: Cache = { version: 1, repos: [], byRepo: {}, synced: "", readmes: {} };

class GitHubStore {
  status = $state<GitHubStatus | null>(null);
  cache = $state<Cache>(EMPTY);
  links = $state<Map<string, Link>>(new Map());
  busy = $state(false);
  error = $state("");
  private applied: Record<string, string[]> = {};
  /** The computer that moves tasks, written in the (synced) ledger. */
  mover = $state<Mover | null>(null);
  private started = false;

  async start() {
    if (this.started) return;
    this.started = true;
    try {
      const text = await app.fileStore?.read(CACHE);
      if (text) this.cache = { ...EMPTY, ...JSON.parse(text) };
    } catch {
      this.cache = EMPTY;
    }
    await this.readLedger();
    await this.refreshStatus();
    this.relink();
    void this.sync();
    setInterval(() => void this.sync(), EVERY);
  }

  async refreshStatus() {
    try {
      this.status = await gh.status();
    } catch (error) {
      this.error = String(error);
    }
  }

  get repos(): RepoInfo[] {
    return this.cache.repos;
  }

  /** Pull requests and commits of a repository, as last read. */
  activity(repo: string): RepoCache | undefined {
    return this.cache.byRepo[repo];
  }

  info(repo: string): RepoInfo | undefined {
    return this.cache.repos.find((r) => r.full_name.toLowerCase() === repo.toLowerCase());
  }

  /** The README, read again only after a push; offline, as it was. */
  async readme(repo: string): Promise<string> {
    const info = this.info(repo);
    const kept = this.cache.readmes[repo];
    if (kept && (!info || kept.pushed === info.pushed_at)) return kept.html;
    try {
      const html = await web.readme(repo);
      this.cache.readmes[repo] = { html, pushed: info?.pushed_at ?? "" };
      await this.save();
      return html;
    } catch (error) {
      if (kept) return kept.html;
      throw error;
    }
  }

  /** Reads one repository's pull requests now, and what they mean for its tasks. */
  async readPulls(repo: string) {
    const name = this.info(repo)?.full_name ?? repo;
    const pulls = await gh.pulls(name);
    this.cache.byRepo[name] = { ...(this.cache.byRepo[name] ?? blank()), pulls };
    this.relink();
  }

  private async save() {
    await app.fileStore?.write(CACHE, JSON.stringify(this.cache));
  }

  /** The note of a repository, by its owner/name. */
  notePath(repo: string): string | undefined {
    return repoPaths(this.cache.repos, app.settings.github.folder, noteIndex.notes).get(repo);
  }

  async sync() {
    if (this.busy || !this.status?.signedIn || !app.vault) return;
    this.busy = true;
    try {
      const repos = await gh.repos();
      this.cache.repos = repos;
      const projects = readProjects(noteIndex.notes).filter(
        (p) => p.repo && p.status !== "archived",
      );
      const followed = [...new Set(projects.map((p) => p.repo!.toLowerCase()))];
      for (const repo of repos) {
        const linked = followed.includes(repo.full_name.toLowerCase());
        await this.readRepo(repo, linked);
      }
      await this.writeRepoNotes(repos);
      await this.numberProjectTasks();
      this.cache.synced = new Date().toISOString();
      await this.save();
      this.relink();
      await this.readLedger();
      if (await this.mayMove()) await this.moveTasks();
      this.error = "";
    } catch (error) {
      this.error = String(error);
    } finally {
      this.busy = false;
    }
  }

  private async readRepo(repo: RepoInfo, linked: boolean) {
    const name = repo.full_name;
    const known = this.cache.byRepo[name] ?? blank();
    // The latest release only changes when something is pushed.
    if (known.releaseFor !== repo.pushed_at) {
      known.release = await gh.release(name);
      known.releaseFor = repo.pushed_at;
    }
    if (linked) {
      known.pulls = await gh.pulls(name);
      for (const pull of known.pulls) {
        if (known.pullCommits[pull.number]?.updated === pull.updated_at) continue;
        const commits = await gh.pullCommits(name, pull.number);
        known.pullCommits[pull.number] = {
          updated: pull.updated_at,
          messages: commits.map((c) => c.message),
        };
      }
      // Commits on any branch, so work on a branch moves a task before there's a pull request.
      const since = known.polled || new Date(Date.now() - 30 * 86_400_000).toISOString();
      const branches = await gh.branches(name);
      for (const branch of branches) {
        if (known.branches[branch.name] === branch.sha) continue;
        const commits = await gh.commits(name, branch.name, since);
        const seen = new Set(known.commits.map((c) => c.sha));
        known.commits.push(...commits.filter((c) => !seen.has(c.sha)));
        known.branches[branch.name] = branch.sha;
      }
      known.commits = known.commits.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 300);
      known.polled = new Date().toISOString();
      await this.savePictures(name, known);
    }
    this.cache.byRepo[name] = known;
  }

  /**
   * Screenshots in pull requests, kept in the repository's gallery: read again when a
   * description changes, and only for descriptions with pictures. A few per round.
   */
  private async savePictures(repo: string, known: RepoCache) {
    const store = app.fileStore;
    if (!store) return;
    if (Array.isArray(known.pictures)) known.pictures = {};
    const waiting = known.pulls
      .filter((p) => HAS_PICTURE.test(p.body) && known.pictures[p.number] !== hash(p.body))
      .slice(0, 8);
    for (const pull of waiting) {
      const pictures = await gh.pullPictures(repo, pull.number);
      for (const [i, picture] of pictures.entries()) {
        const file = joinPath(pictureFolder(repo), pictureName(pull, i, picture.extension));
        const bytes = Uint8Array.from(atob(picture.data), (c) => c.charCodeAt(0));
        await store.writeBytes(file, bytes);
      }
      known.pictures[pull.number] = hash(pull.body);
    }
  }

  private async writeRepoNotes(repos: RepoInfo[]) {
    const paths = repoPaths(repos, app.settings.github.folder, noteIndex.notes);
    let wrote = false;
    for (const repo of repos) {
      const path = paths.get(repo.full_name)!;
      const existing = noteIndex.notes.find((n) => n.path === path)?.content ?? null;
      const next = repoNote(existing, repo, this.cache.byRepo[repo.full_name]?.release ?? null);
      if (next !== existing) {
        await app.vault!.save(path, next);
        wrote = true;
      }
    }
    if (wrote) await noteIndex.reload();
  }

  /** Ids for project tasks that have none, except in the note you're typing in. */
  private async numberProjectTasks() {
    let wrote = false;
    for (const project of readProjects(noteIndex.notes)) {
      if (!project.key) continue;
      const folder = projectFolder(project.path, noteIndex.notes);
      const taken = takenIds(project.key, noteIndex.notes);
      for (const note of noteIndex.notes) {
        if (!inProject(note.path, project.path, folder) || note.path === workspace.activePath)
          continue;
        const next = numberTasks(note.content, project.key, taken);
        if (next === note.content) continue;
        taken.push(...takenIds(project.key, [{ ...note, content: next }]));
        await app.vault!.save(note.path, next);
        wrote = true;
      }
    }
    if (wrote) await noteIndex.reload();
  }

  /** Which pull requests and commits name which tasks (for boards and repository notes). */
  relink() {
    this.links = linkTasks(this.allTasks(), this.activities());
  }

  allTasks(): ProjectTask[] {
    return readProjects(noteIndex.notes).flatMap((p) => projectTasks(p, noteIndex.notes));
  }

  private activities(): Activity[] {
    return Object.entries(this.cache.byRepo).map(([repo, known]) => ({
      repo,
      pulls: known.pulls.map((p) => ({
        number: p.number,
        title: p.title,
        body: p.body,
        state: p.state,
        draft: p.draft,
        mergedAt: p.merged_at,
        branch: p.branch,
        url: p.url,
        updatedAt: p.updated_at,
        commits: known.pullCommits[p.number]?.messages ?? [],
      })),
      commits: known.commits.map((c) => ({
        sha: c.sha,
        message: c.message,
        date: c.date,
        url: c.url,
      })),
    }));
  }

  /** The ledger syncs between computers: read it fresh before using it. */
  private async readLedger() {
    try {
      const text = await app.fileStore?.read(LEDGER);
      const ledger = text ? JSON.parse(text) : {};
      this.applied = ledger.applied ?? {};
      this.mover = ledger.mover?.id ? ledger.mover : null;
    } catch {
      this.applied = {};
      this.mover = null;
    }
  }

  private async writeLedger() {
    await app.fileStore?.write(
      LEDGER,
      JSON.stringify({ version: 1, applied: this.applied, mover: this.mover }, null, 2),
    );
  }

  /**
   * Whether this computer moves tasks. One computer does, so two that sync don't both:
   * the first to want it claims it in the vault; another one wanting it later steps back,
   * until you turn it on there (Settings → GitHub), which moves the claim.
   */
  private async mayMove(): Promise<boolean> {
    const status = this.status;
    if (!status?.moves) return false;
    if (!this.mover) {
      this.mover = { id: status.computer, name: await computerName() };
      await this.writeLedger();
      return true;
    }
    if (this.mover.id === status.computer) return true;
    this.status = await gh.setMoves(false);
    notify.show(`${this.mover.name} moves project tasks: switch it in Settings → GitHub`, "info");
    return false;
  }

  /** "This computer moves tasks", on or off. On takes the job from the other computer. */
  async setMoves(on: boolean) {
    this.status = await gh.setMoves(on);
    await this.readLedger();
    if (on) this.mover = { id: this.status.computer, name: await computerName() };
    else if (this.mover?.id === this.status.computer) this.mover = null;
    await this.writeLedger();
  }

  private async moveTasks() {
    const tasks = this.allTasks();
    const planned = moves(tasks, this.links, states(), this.applied);
    if (!planned.seen.length) return;
    await saveAll();
    const byPath = new Map<string, typeof planned.moves>();
    for (const move of planned.moves)
      byPath.set(move.task.path, [...(byPath.get(move.task.path) ?? []), move]);
    for (const [path, list] of byPath) {
      let content = await app.vault!.read(path);
      for (const move of list) {
        const lines = content.split("\n");
        // The line may have moved since it was read: find the task by its id.
        const line = mentions(lines[move.task.line] ?? "", [move.task.project.key!]).includes(
          move.task.id!,
        )
          ? move.task.line
          : lines.findIndex(
              (l) =>
                /^\s*[-*] \[.\] /.test(l) &&
                mentions(l, [move.task.project.key!]).includes(move.task.id!),
            );
        if (line >= 0) content = setTaskMark(content, line, move.to);
      }
      await app.vault!.save(path, content);
    }
    for (const { id, event } of planned.seen)
      this.applied[id] = [...(this.applied[id] ?? []), event].slice(-30);
    await app.fileStore?.write(
      LEDGER,
      JSON.stringify({ version: 1, applied: this.applied, mover: this.mover }, null, 2),
    );
    if (planned.moves.length) {
      await noteIndex.reload();
      app.changed();
      const [first, ...more] = planned.moves;
      const text = `${first.task.id} is now ${stateLabel(first.to).toLowerCase()}: ${first.because}`;
      notify.show(more.length ? `${text}. ${more.length} more moved too` : text, "info", 5000);
    }
  }
}

export const github = new GitHubStore();

/** "2026-12-16 PR 41-1.png": the day the pull request opened, so the gallery sorts by it. */
export function pictureName(
  pull: Pick<Pull, "number" | "created_at">,
  index: number,
  extension: string,
) {
  return `${pull.created_at.slice(0, 10)} PR ${pull.number}-${index + 1}.${extension}`;
}
