import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "../fs/tauriStore";
import { pullStatus } from "../projects/automate";
import { demoCall, demoReadme } from "./demo";

/**
 * What the GitHub page reads and changes, in GitHub's own words (its REST API), through
 * the desktop app, which only lets these through (crates/lifehq-core/src/github.rs).
 */
interface Person {
  login: string;
}

/** A pull request or an issue: GitHub numbers and discusses them alike. */
export interface Talk {
  number: number;
  title: string;
  state: "open" | "closed";
  body: string | null;
  body_html?: string;
  html_url: string;
  created_at: string;
  updated_at: string;
  user: Person | null;
  comments?: number;
  labels?: { name: string }[];
  /** Only on issues: set when it is really a pull request. */
  pull_request?: unknown;
  // Only on pull requests.
  draft?: boolean;
  merged_at?: string | null;
  head?: { ref: string; sha: string; repo: { full_name: string } | null };
  base?: { ref: string };
  /** Only when read on its own; null while GitHub works it out. */
  mergeable?: boolean | null;
  mergeable_state?: string;
}

export interface Comment {
  id: number;
  body_html?: string;
  created_at: string;
  user: Person | null;
}

export interface WebCommit {
  sha: string;
  html_url: string;
  commit: { message: string; author: { name: string; date: string } | null };
  files?: WebFile[];
}

export interface WebFile {
  filename: string;
  previous_filename?: string;
  status: string;
  additions: number;
  deletions: number;
  /** Missing for binary and very long files. */
  patch?: string;
}

export interface WebBranch {
  name: string;
  commit: { sha: string };
  protected: boolean;
}

export interface WebRelease {
  id: number;
  tag_name: string;
  name: string | null;
  body_html?: string;
  html_url: string;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  created_at: string;
  assets: { name: string; size: number; download_count: number; browser_download_url: string }[];
}

export const PAGE = 50;

function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  return isTauri()
    ? invoke<T>("github_call", { method, path, body: body ?? null })
    : (demoCall(method, path, body) as Promise<T>);
}

const at = (repo: string, rest: string) => `/repos/${repo}/${rest}`;
/** Branch names keep their slashes: GitHub reads them as part of the address. */
const ref = (name: string) => name.split("/").map(encodeURIComponent).join("/");

export const web = {
  readme: (repo: string): Promise<string> =>
    isTauri() ? invoke("github_readme", { repo }) : Promise.resolve(demoReadme(repo)),

  commits: (repo: string, branch: string, page = 1) =>
    call<WebCommit[]>(
      "GET",
      at(repo, `commits?sha=${encodeURIComponent(branch)}&per_page=${PAGE}&page=${page}`),
    ),
  commit: (repo: string, sha: string) => call<WebCommit>("GET", at(repo, `commits/${sha}`)),

  pulls: (repo: string, state: string, page = 1) =>
    call<Talk[]>(
      "GET",
      at(repo, `pulls?state=${state}&sort=updated&direction=desc&per_page=${PAGE}&page=${page}`),
    ),
  pull: (repo: string, n: number) => call<Talk>("GET", at(repo, `pulls/${n}`)),
  pullFiles: (repo: string, n: number) =>
    call<WebFile[]>("GET", at(repo, `pulls/${n}/files?per_page=100`)),
  pullCommits: (repo: string, n: number) =>
    call<WebCommit[]>("GET", at(repo, `pulls/${n}/commits?per_page=100`)),
  newPull: (
    repo: string,
    pull: { title: string; body: string; head: string; base: string; draft: boolean },
  ) => call<Talk>("POST", at(repo, "pulls"), pull),
  merge: (repo: string, n: number, method: MergeMethod) =>
    call("PUT", at(repo, `pulls/${n}/merge`), { merge_method: method }),

  /** GitHub lists pull requests among the issues: those are left out. */
  issues: async (repo: string, state: string, page = 1) =>
    call<Talk[]>(
      "GET",
      at(repo, `issues?state=${state}&sort=updated&per_page=${PAGE}&page=${page}`),
    ),
  issue: (repo: string, n: number) => call<Talk>("GET", at(repo, `issues/${n}`)),
  newIssue: (repo: string, issue: { title: string; body: string }) =>
    call<Talk>("POST", at(repo, "issues"), issue),
  comments: (repo: string, n: number) =>
    call<Comment[]>("GET", at(repo, `issues/${n}/comments?per_page=100`)),
  comment: (repo: string, n: number, body: string) =>
    call<Comment>("POST", at(repo, `issues/${n}/comments`), { body }),
  setState: (repo: string, kind: "pulls" | "issues", n: number, state: "open" | "closed") =>
    call<Talk>("PATCH", at(repo, `${kind}/${n}`), { state }),

  branches: (repo: string, page = 1) =>
    call<WebBranch[]>("GET", at(repo, `branches?per_page=100&page=${page}`)),
  newBranch: (repo: string, name: string, sha: string) =>
    call("POST", at(repo, "git/refs"), { ref: `refs/heads/${name}`, sha }),
  deleteBranch: (repo: string, name: string) =>
    call("DELETE", at(repo, `git/refs/heads/${ref(name)}`)),
  compare: (repo: string, base: string, head: string) =>
    call<{ ahead_by: number; behind_by: number; commits: WebCommit[]; files: WebFile[] }>(
      "GET",
      at(repo, `compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}`),
    ),

  releases: (repo: string, page = 1) =>
    call<WebRelease[]>("GET", at(repo, `releases?per_page=${PAGE}&page=${page}`)),
  newRelease: (
    repo: string,
    release: {
      tag_name: string;
      target_commitish: string;
      name: string;
      body: string;
      draft: boolean;
      prerelease: boolean;
      generate_release_notes: boolean;
    },
  ) => call<WebRelease>("POST", at(repo, "releases"), release),
};

/** Open, draft, merged or closed. */
export const talkStatus = (kind: "pulls" | "issues", t: Talk) =>
  kind === "issues"
    ? t.state
    : pullStatus({ state: t.state, draft: !!t.draft, mergedAt: t.merged_at ?? "" });

export const talkIcon = (kind: "pulls" | "issues", t: Talk) =>
  kind === "issues"
    ? t.state === "open"
      ? "circle-dot"
      : "circle-check"
    : t.merged_at
      ? "git-merge"
      : "git-pull-request";

export type MergeMethod = "merge" | "squash" | "rebase";

export const MERGE_METHODS: { id: MergeMethod; label: string }[] = [
  { id: "merge", label: "Merge, keeping every commit" },
  { id: "squash", label: "Squash into one commit" },
  { id: "rebase", label: "Rebase onto the branch" },
];

/** "3 hours ago", "yesterday", "12 Nov". */
export function ago(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return "";
  const then = new Date(iso);
  const minutes = Math.round((now.getTime() - then.getTime()) / 60_000);
  const say = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (minutes < 60) return minutes < 1 ? "just now" : say.format(-minutes, "minute");
  if (minutes < 24 * 60) return say.format(-Math.round(minutes / 60), "hour");
  if (minutes < 14 * 24 * 60) return say.format(-Math.round(minutes / 1440), "day");
  const year = then.getFullYear() === now.getFullYear() ? undefined : "numeric";
  return then.toLocaleDateString(undefined, { day: "numeric", month: "short", year });
}
