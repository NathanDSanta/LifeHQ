import type { ProjectTask } from "./projects";
import { mentions } from "./projects";
import { CANCELLED, type TaskState, type Trigger } from "./states";

/**
 * Which pull requests and commits name which tasks, and where that moves the tasks.
 * Pure: the GitHub store feeds it what it read, and writes the moves to the notes.
 */
export interface PullInfo {
  number: number;
  title: string;
  body: string;
  state: string;
  draft: boolean;
  mergedAt: string;
  branch: string;
  url: string;
  updatedAt: string;
  /** Its commits' messages. */
  commits: string[];
}

export interface CommitInfo {
  sha: string;
  message: string;
  date: string;
  url: string;
}

export interface Activity {
  repo: string;
  pulls: PullInfo[];
  commits: CommitInfo[];
}

export type PullStatus = "draft" | "open" | "merged" | "closed";

export interface Link {
  pulls: { number: number; status: PullStatus; title: string; url: string }[];
  commits: CommitInfo[];
}

export function pullStatus(pull: Pick<PullInfo, "state" | "draft" | "mergedAt">): PullStatus {
  if (pull.mergedAt) return "merged";
  if (pull.state === "closed") return "closed";
  return pull.draft ? "draft" : "open";
}

/** For each task id: the pull requests and commits that name it (or that it names). */
export function linkTasks(tasks: ProjectTask[], activity: Activity[]): Map<string, Link> {
  const links = new Map<string, Link>();
  const link = (id: string) => {
    if (!links.has(id)) links.set(id, { pulls: [], commits: [] });
    return links.get(id)!;
  };
  for (const task of tasks) {
    if (!task.id || !task.project.repo || !task.project.key) continue;
    const repo = activity.find((a) => a.repo.toLowerCase() === task.project.repo!.toLowerCase());
    if (!repo) continue;
    const key = [task.project.key];
    for (const pull of repo.pulls) {
      const text = [pull.title, pull.body, pull.branch, ...pull.commits].join("\n");
      if (mentions(text, key).includes(task.id) || task.pulls.includes(pull.number)) {
        const entry = link(task.id);
        if (!entry.pulls.some((p) => p.number === pull.number)) {
          entry.pulls.push({
            number: pull.number,
            status: pullStatus(pull),
            title: pull.title,
            url: pull.url,
          });
        }
      }
    }
    for (const commit of repo.commits) {
      if (mentions(commit.message, key).includes(task.id)) {
        const entry = link(task.id);
        if (!entry.commits.some((c) => c.sha === commit.sha)) entry.commits.push(commit);
      }
    }
  }
  return links;
}

/** What must be true on GitHub before a task belongs in a state: it is why it moves there. */
export function needs(state: TaskState | undefined): "open" | "merged" | null {
  if (state?.when.includes("pr-merged")) return "merged";
  return state?.when.includes("pr-open") ? "open" : null;
}

export interface Move {
  task: ProjectTask;
  to: string;
  /** "PR #42 merged", "commit abc1234". */
  because: string;
  /** Recorded once applied, so the same event never moves the task twice. */
  event: string;
}

/**
 * Where each linked task should go. The strongest thing on GitHub decides: a merged pull
 * request, then an open one, a draft, a closed one, then a commit. Tasks only move forward
 * through the states (a closed pull request may move one back), each event moves a task
 * once (so you can move it back yourself), and cancelled tasks stay put.
 */
export function moves(
  tasks: ProjectTask[],
  links: Map<string, Link>,
  order: TaskState[],
  applied: Record<string, string[]>,
): { moves: Move[]; seen: { id: string; event: string }[] } {
  const result: Move[] = [];
  const seen: { id: string; event: string }[] = [];
  for (const task of tasks) {
    if (!task.id || task.mark === CANCELLED.mark) continue;
    const link = links.get(task.id);
    if (!link) continue;
    const happened = strongest(link);
    if (!happened) continue;
    if ((applied[task.id] ?? []).includes(happened.event)) continue;
    seen.push({ id: task.id, event: happened.event });
    const target = order.findIndex((s) => s.when.includes(happened.trigger));
    const now = order.findIndex(
      (s) => s.mark === task.mark || (task.mark === "X" && s.mark === "x"),
    );
    if (target < 0 || target === now) continue;
    if (target < now && happened.trigger !== "pr-closed") continue;
    result.push({ task, to: order[target].mark, because: happened.because, event: happened.event });
  }
  return { moves: result, seen };
}

function strongest(link: Link): { trigger: Trigger; event: string; because: string } | null {
  const rank: PullStatus[] = ["merged", "open", "draft", "closed"];
  for (const status of rank) {
    const pull = link.pulls.find((p) => p.status === status);
    if (pull) {
      return {
        trigger: `pr-${status}` as Trigger,
        event: `pr:${pull.number}:${status}`,
        because: `PR #${pull.number} ${status === "open" ? "opened" : status === "draft" ? "opened as a draft" : status === "closed" ? "closed without merging" : "merged"}`,
      };
    }
  }
  const commit = [...link.commits].sort((a, b) => b.date.localeCompare(a.date))[0];
  return commit
    ? {
        trigger: "commit",
        event: `commit:${commit.sha}`,
        because: `commit ${commit.sha.slice(0, 7)}`,
      }
    : null;
}
