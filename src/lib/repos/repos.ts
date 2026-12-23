/** A clone on this computer, as the desktop app reports it (crates/lifehq-core/src/repos.rs). */
export interface LocalRepo {
  path: string;
  name: string;
  repo: string | null;
  branch: string | null;
  behind: number;
  ahead: number;
  dirty: boolean;
  moved: number;
  error: string | null;
}

/** Something you do to a clone (crates/lifehq-core/src/worktree.rs). */
export type Job =
  | { do: "changes" | "undo" | "push" | "pull" | "branches" }
  | { do: "diff"; file: string }
  | { do: "show"; sha: string }
  | { do: "commit"; files: string[]; message: string }
  | { do: "discard"; files: string[] }
  | { do: "switch"; branch: string; create: boolean }
  | { do: "deleteBranch"; branch: string; force: boolean };

export interface LocalChange {
  file: string;
  kind: "new" | "changed" | "deleted" | "renamed" | "conflict";
  from: string | null;
}

export interface LocalCommit {
  sha: string;
  message: string;
  date: string;
  author: string;
}

export interface LocalBranch {
  name: string;
  current: boolean;
  ahead: number;
  behind: number;
  /** GitHub has it too. */
  published: boolean;
  date: string;
  subject: string;
}

/** How a clone stands, in a few words and in a sentence. Nothing short: it is up to date. */
export function describeRepo(repo: LocalRepo): { short: string; long: string; warn: boolean } {
  const commits = (n: number) => `${n} ${n === 1 ? "commit" : "commits"}`;
  if (repo.error) return { short: "Not updated", long: `Not updated: ${repo.error}`, warn: true };
  if (repo.behind && repo.dirty)
    return {
      short: `${repo.behind} behind`,
      long: `${commits(repo.behind)} behind. It has changes that aren't committed, so it was left alone.`,
      warn: true,
    };
  if (repo.behind && repo.ahead)
    return {
      short: `${repo.behind} behind`,
      long: `${commits(repo.behind)} behind and ${commits(repo.ahead)} ahead, so it was left alone.`,
      warn: true,
    };
  if (repo.behind)
    return { short: `${repo.behind} behind`, long: `${commits(repo.behind)} behind`, warn: false };
  if (repo.ahead)
    return { short: `${repo.ahead} to push`, long: `${commits(repo.ahead)} to push`, warn: false };
  if (repo.dirty)
    return { short: "Uncommitted", long: "It has changes that aren't committed", warn: false };
  return { short: "", long: "Up to date", warn: false };
}

/** What to tell after an update: only news, so clones already told about stay quiet. */
export function repoNews(before: LocalRepo[], after: LocalRepo[]): string | null {
  const moved = after.filter((r) => r.moved);
  const stuck = after.filter((r) => {
    const was = before.find((b) => b.path === r.path);
    return r.behind > 0 && r.behind !== was?.behind && (r.dirty || r.ahead > 0);
  });
  const names = (list: LocalRepo[]) =>
    list.length > 2 ? `${list.length} repositories` : list.map((r) => r.name).join(" and ");
  const parts = [
    ...(moved.length ? [`Updated ${names(moved)}`] : []),
    ...(stuck.length ? [`${names(stuck)} left alone: there is work of yours in it`] : []),
  ];
  return parts.length ? parts.join(". ") : null;
}
