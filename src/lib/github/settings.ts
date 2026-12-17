import { DEFAULT_STATES, normalizeStates, type TaskState } from "../projects/states";

/** GitHub settings that every computer shares (the sign-in itself stays per computer). */
export interface GitHubSettings {
  /** Your GitHub App's client ID ("Iv23li…"); not a secret. */
  clientId: string;
  /** The app's name in its github.com/apps/<slug> address, for the install link. */
  appSlug: string;
  /** Where repository notes go. */
  folder: string;
  states: TaskState[];
}

export const DEFAULT_GITHUB: GitHubSettings = {
  clientId: "",
  appSlug: "",
  folder: "GitHub",
  states: DEFAULT_STATES,
};

export function normalizeGitHub(saved: unknown): GitHubSettings {
  const s = (saved && typeof saved === "object" ? saved : {}) as Partial<GitHubSettings>;
  const text = (value: unknown, fallback: string) =>
    typeof value === "string" ? value.trim() : fallback;
  const folder = text(s.folder, "GitHub").replace(/^\/+|\/+$/g, "") || "GitHub";
  return {
    clientId: text(s.clientId, ""),
    appSlug: text(s.appSlug, "").replace(/^https:\/\/github\.com\/apps\//, ""),
    folder: folder.startsWith(".") ? "GitHub" : folder,
    states: normalizeStates(s.states),
  };
}
