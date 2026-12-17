import type { KeymapOverrides } from "../keys/keymap";
import { isPalette, type FolderPalette } from "../sidebar/folderColors";
import { DEFAULT_PLANNER, normalizePlanner, type PlannerSettings } from "../planner/settings";
import { DEFAULT_GITHUB, normalizeGitHub, type GitHubSettings } from "../github/settings";

export type CalendarView = "month" | "week" | "workweek" | "day";

/** What the graph page shows. */
export interface GraphPrefs {
  /** Links to notes that do not exist yet. */
  missing: boolean;
  /** Notes with no links at all. */
  orphans: boolean;
  /** How many links out a local graph reaches. */
  depth: number;
}

/** Your profile: the name and colour on the round button at the top right. */
export interface Profile {
  id: string;
  name: string;
  color: string;
}

/** Settings saved in the vault at .lifehq/settings.json, so they follow the vault between machines. */
export interface Settings {
  /** What you call this vault. Empty: the folder's name. */
  vaultName: string;
  theme: "dark" | "light";
  /** The gradient folders are coloured with in the sidebar and the graph. */
  folderColors: FolderPalette;
  musicFolder: string;
  vimMode: boolean;
  lineNumbers: "off" | "relative" | "absolute";
  banners: "all" | "daily" | "off";
  keymaps: KeymapOverrides;
  calendarView: CalendarView;
  sidebarOpen: boolean;
  graph: GraphPrefs;
  profile: Profile;
  /** How the planner fits tasks, hobbies and projects into your week. */
  planner: PlannerSettings;
  /** GitHub: your app's client ID, repository notes, task states. */
  github: GitHubSettings;
}

export const SETTINGS_PATH = ".lifehq/settings.json";

export const DEFAULT_SETTINGS: Settings = {
  vaultName: "",
  theme: "dark",
  folderColors: "aurora",
  musicFolder: "",
  vimMode: true,
  lineNumbers: "relative",
  banners: "all",
  keymaps: { leader: {}, ctrl: {} },
  calendarView: "week",
  sidebarOpen: true,
  graph: { missing: false, orphans: true, depth: 2 },
  profile: { id: "", name: "", color: "#8b7bff" },
  planner: DEFAULT_PLANNER,
  github: DEFAULT_GITHUB,
};

/** Reads saved settings, filling anything missing or broken with defaults. */
export function parseSettings(json: string | null): Settings {
  if (!json) return withProfileId({ ...DEFAULT_SETTINGS });
  try {
    const saved = JSON.parse(json);
    const merged: Settings = {
      ...DEFAULT_SETTINGS,
      ...saved,
      keymaps: { leader: {}, ctrl: {}, ...saved.keymaps },
      profile: { ...DEFAULT_SETTINGS.profile, ...saved.profile },
      graph: { ...DEFAULT_SETTINGS.graph, ...saved.graph },
    };
    merged.planner = normalizePlanner(saved.planner);
    merged.github = normalizeGitHub(saved.github);
    if (!isPalette(merged.folderColors)) merged.folderColors = DEFAULT_SETTINGS.folderColors;
    if (typeof merged.vaultName !== "string") merged.vaultName = "";
    return withProfileId(merged);
  } catch {
    return withProfileId({ ...DEFAULT_SETTINGS });
  }
}

/** Gives the profile a stable id the first time. */
function withProfileId(settings: Settings): Settings {
  if (settings.profile.id) return settings;
  const id = globalThis.crypto?.randomUUID?.() ?? `p-${Date.now().toString(36)}`;
  return { ...settings, profile: { ...settings.profile, id } };
}
