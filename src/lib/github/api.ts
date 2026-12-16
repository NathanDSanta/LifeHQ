import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "../fs/tauriStore";
import type { ReleaseInfo, RepoInfo } from "../projects/repoNotes";

/**
 * GitHub through the desktop app (src-tauri/src/github.rs). The browser preview pretends
 * to be signed in, with a made-up repository, so projects and boards can be tried.
 */
export interface GitHubStatus {
  signedIn: boolean;
  login: string;
  /** This computer wants to move project tasks (the vault says which one does). */
  moves: boolean;
  /** This computer's id. */
  computer: string;
}

export interface DeviceCode {
  device_code: string;
  user_code: string;
  verification_uri: string;
  expires_in: number;
  interval: number;
}

export interface Pull {
  number: number;
  title: string;
  body: string;
  state: string;
  draft: boolean;
  merged_at: string;
  closed_at: string;
  updated_at: string;
  created_at: string;
  url: string;
  branch: string;
  author: string;
}

export interface Commit {
  sha: string;
  message: string;
  date: string;
  author: string;
  url: string;
}

export interface Branch {
  name: string;
  sha: string;
}

export interface Picture {
  extension: string;
  data: string;
}

const desktop = () => isTauri();

export const gh = {
  status: (): Promise<GitHubStatus> =>
    desktop()
      ? invoke("github_status")
      : Promise.resolve({ signedIn: true, login: "demo", moves: true, computer: "preview" }),
  signInStart: (clientId: string): Promise<DeviceCode> =>
    invoke("github_sign_in_start", { clientId }),
  signInPoll: (
    deviceCode: string,
    interval: number,
  ): Promise<{ done: boolean; interval: number }> =>
    invoke("github_sign_in_poll", { deviceCode, interval }),
  signOut: (): Promise<GitHubStatus> => invoke("github_sign_out"),
  setMoves: (on: boolean): Promise<GitHubStatus> =>
    desktop()
      ? invoke("github_set_moves", { on })
      : Promise.resolve({ signedIn: true, login: "demo", moves: on, computer: "preview" }),
  repos: (): Promise<RepoInfo[]> =>
    desktop() ? invoke("github_repos") : Promise.resolve(DEMO_REPOS),
  pulls: (repo: string): Promise<Pull[]> =>
    desktop()
      ? invoke("github_pulls", { repo })
      : Promise.resolve(repo === DEMO_REPOS[0].full_name ? demoPulls() : []),
  pullCommits: (repo: string, number: number): Promise<Commit[]> =>
    desktop() ? invoke("github_pull_commits", { repo, number }) : Promise.resolve([]),
  branches: (repo: string): Promise<Branch[]> =>
    desktop()
      ? invoke("github_branches", { repo })
      : Promise.resolve([
          { name: "develop", sha: "d1" },
          { name: "lif-9-tray", sha: "t1" },
        ]),
  commits: (repo: string, branch: string, since: string): Promise<Commit[]> =>
    desktop()
      ? invoke("github_commits", { repo, branch, since })
      : Promise.resolve(
          branch === "lif-9-tray"
            ? [demoCommit("9f3c2a1", "wip(tray): show the sync state LIF-9", 1)]
            : [],
        ),
  release: (repo: string): Promise<ReleaseInfo | null> =>
    desktop()
      ? invoke("github_release", { repo })
      : Promise.resolve({ tag: "v0.2.0", name: "LifeHQ 0.2.0", published_at: ago(1), url: "" }),
  pullPictures: (repo: string, number: number): Promise<Picture[]> =>
    desktop() ? invoke("github_pull_pictures", { repo, number }) : Promise.resolve([]),
};

function ago(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

const DEMO_REPOS: RepoInfo[] = [
  {
    full_name: "NathanDSanta/LifeHQ",
    name: "LifeHQ",
    description: "A calm, local-first home for your notes, diary, tasks and week.",
    url: "https://github.com/NathanDSanta/LifeHQ",
    homepage: "https://nathandsanta.github.io/LifeHQ/",
    language: "TypeScript",
    stars: 3,
    forks: 0,
    open_issues: 2,
    private: false,
    archived: false,
    default_branch: "develop",
    pushed_at: ago(0),
    topics: ["tauri", "svelte", "notes"],
  },
  {
    full_name: "NathanDSanta/dotfiles",
    name: "dotfiles",
    description: "niri, noctalia and Neovim setup.",
    url: "https://github.com/NathanDSanta/dotfiles",
    homepage: "",
    language: "Lua",
    stars: 0,
    forks: 0,
    open_issues: 0,
    private: true,
    archived: false,
    default_branch: "main",
    pushed_at: ago(6),
    topics: [],
  },
];

function demoCommit(sha: string, message: string, days: number): Commit {
  return { sha: sha.padEnd(40, "0"), message, date: ago(days), author: "demo", url: "" };
}

function demoPulls(): Pull[] {
  const base = { body: "", closed_at: "", created_at: ago(3), author: "demo" };
  return [
    {
      ...base,
      number: 41,
      title: "feat(places): place notes and a map",
      body: "Closes LIF-4.",
      state: "open",
      draft: false,
      merged_at: "",
      updated_at: ago(0),
      url: "https://github.com/NathanDSanta/LifeHQ/pull/41",
      branch: "lif-4-map",
    },
    {
      ...base,
      number: 42,
      title: "feat(planner): timetable LIF-5 LIF-6",
      state: "open",
      draft: true,
      merged_at: "",
      updated_at: ago(0),
      url: "https://github.com/NathanDSanta/LifeHQ/pull/42",
      branch: "planner",
    },
    {
      ...base,
      number: 29,
      title: "feat: pop-out dashboards (LIF-2)",
      state: "closed",
      draft: false,
      merged_at: ago(5),
      closed_at: ago(5),
      updated_at: ago(5),
      url: "https://github.com/NathanDSanta/LifeHQ/pull/29",
      branch: "dashboards",
    },
  ];
}
