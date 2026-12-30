import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { isTauri } from "../fs/tauriStore";
import { notify } from "../ui/notify.svelte";
import { demoClones, demoWork } from "../github/demo";
import { repoNews, type Job, type LocalRepo } from "./repos";

const EVERY = 15 * 60_000;

interface Settings {
  folder: string | null;
  alone: string[];
  /** Clones matched to a repository by hand: owner/name to folder. */
  links: Record<string, string>;
}

/**
 * The clones on this computer, kept up to date in the background while the app runs: on
 * start and every 15 minutes, once you choose the folder they are in.
 */
class LocalRepos {
  folder = $state<string | null>(null);
  alone = $state<string[]>([]);
  links = $state<Record<string, string>>({});
  list = $state<LocalRepo[]>([]);
  busy = $state(false);
  private updated = $state<Date | null>(null);

  async start() {
    if (!isTauri()) return void (this.list = demoClones());
    this.keep(await invoke<Settings>("repos_settings"));
    if (this.any) {
      this.list = await invoke<LocalRepo[]>("repos_list");
      void this.update();
    }
    setInterval(() => void this.update(), EVERY);
  }

  private get any(): boolean {
    return !!this.folder || Object.keys(this.links).length > 0;
  }

  get summary(): string {
    const n = this.list.length;
    const count = `${n} local ${n === 1 ? "copy" : "copies"}`;
    if (!this.updated) return count;
    const at = this.updated.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    return `${count} updated at ${at}`;
  }

  of(repo: string | null): LocalRepo | undefined {
    const name = repo?.toLowerCase();
    return name ? this.list.find((r) => r.repo?.toLowerCase() === name) : undefined;
  }

  async chooseFolder() {
    if (!isTauri()) return notify.show("Only in the desktop app", "warn");
    const folder = await open({ directory: true, title: "Where are your repositories?" });
    if (typeof folder === "string") await this.setFolder(folder);
  }

  async setFolder(folder: string | null) {
    try {
      this.keep(await invoke<Settings>("repos_set_folder", { folder }));
      this.list = await invoke<LocalRepo[]>("repos_list");
      this.updated = null;
      if (folder) await this.update();
    } catch (error) {
      notify.show(String(error), "error");
    }
  }

  async leaveAlone(repo: LocalRepo, alone: boolean) {
    this.keep(await invoke<Settings>("repos_leave_alone", { path: repo.path, alone }));
  }

  /** Updates every clone, or the one named, and tells what changed. */
  async update(one?: LocalRepo) {
    if (this.busy || !this.any) return;
    this.busy = true;
    try {
      const fresh = await invoke<LocalRepo[]>("repos_update", { path: one?.path ?? null });
      const news = repoNews(this.list, fresh);
      const known = await invoke<LocalRepo[]>("repos_list");
      this.list = known.map((r) => fresh.find((f) => f.path === r.path) ?? r);
      if (!one) this.updated = new Date();
      if (news) notify.show(news, "info", 6000);
      else if (one) {
        const problem = fresh[0]?.error;
        notify.show(problem ?? `${one.name} is up to date`, problem ? "error" : "info");
      }
    } catch (error) {
      notify.show(String(error), "error");
    } finally {
      this.busy = false;
    }
  }

  /** Does something to a clone, then reads how it stands. Throws what git complains about. */
  async work<T>(repo: LocalRepo, job: Job): Promise<T> {
    try {
      if (!isTauri()) return (await demoWork(job)) as T;
      return await invoke<T>("repos_work", { path: repo.path, job });
    } finally {
      if (!["changes", "diff", "show", "branches"].includes(job.do)) await this.refresh();
    }
  }

  private async refresh() {
    this.list = isTauri() ? await invoke<LocalRepo[]>("repos_list") : demoClones();
  }

  /** Says which folder on this computer is a repository's clone. */
  async match(repo: string) {
    if (!isTauri()) return notify.show("Only in the desktop app", "warn");
    const path = await open({ directory: true, title: `Where is ${repo} on this computer?` });
    if (typeof path === "string") await this.link(repo, path);
  }

  async link(repo: string, path: string | null) {
    try {
      this.keep(await invoke<Settings>("repos_link", { repo, path }));
      await this.refresh();
      if (path) notify.show(`${repo} is matched with ${path}`);
    } catch (error) {
      notify.show(String(error), "error");
    }
  }

  /** Clones a repository into the folder with the others. */
  async clone(repo: string) {
    if (!isTauri()) return notify.show("Only in the desktop app", "warn");
    if (!this.folder) await this.chooseFolder();
    if (!this.folder) return;
    notify.show(`Cloning ${repo}`);
    try {
      await invoke("repos_clone", { repo });
      await this.refresh();
      notify.show(`${repo} is on this computer now`);
    } catch (error) {
      notify.show(String(error), "error");
    }
  }

  async reveal(repo: LocalRepo) {
    await invoke("repos_reveal", { path: repo.path }).catch((e) => notify.show(String(e), "error"));
  }

  private keep(settings: Settings) {
    this.folder = settings.folder;
    this.alone = settings.alone;
    this.links = settings.links;
  }
}

export const localRepos = new LocalRepos();
