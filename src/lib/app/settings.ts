import type { KeyMap } from "../keys/keymap";
import { isPalette, type FolderPalette } from "../sidebar/folderColors";
import { DEFAULT_PLANNER, normalizePlanner, type PlannerSettings } from "../planner/settings";
import { DAY_FORMATS, formatProblem } from "../vault/dayNames.svelte";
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

/** Settings saved in the vault at .lifehq/settings.json, so they follow the vault between machines. */
export interface Settings {
  /** Which design wrote these: older ones start again with plain grey folders. */
  design: 2;
  /** What you call this vault. Empty: the folder's name. */
  vaultName: string;
  theme: "dark" | "light";
  /** The gradient folders are coloured with in the sidebar and the graph. */
  folderColors: FolderPalette;
  musicFolder: string;
  /** How diary notes are named, newest first: earlier ways are kept so those days are still found. */
  diaryNames: string[];
  /** Your own shortcuts, on top of the defaults. */
  keymaps: KeyMap;
  calendarView: CalendarView;
  sidebarOpen: boolean;
  graph: GraphPrefs;
  /** How the planner fits tasks, hobbies and projects into your week. */
  planner: PlannerSettings;
  /** GitHub: your app's client ID, repository notes, task states. */
  github: GitHubSettings;
}

export const SETTINGS_PATH = ".lifehq/settings.json";

export const DEFAULT_SETTINGS: Settings = {
  design: 2,
  vaultName: "",
  theme: "dark",
  folderColors: "off",
  musicFolder: "",
  diaryNames: [DAY_FORMATS[0]],
  keymaps: {},
  calendarView: "week",
  sidebarOpen: true,
  graph: { missing: false, orphans: true, depth: 2 },
  planner: DEFAULT_PLANNER,
  github: DEFAULT_GITHUB,
};

/** Reads saved settings, filling anything missing or broken with defaults. */
export function parseSettings(json: string | null): Settings {
  if (!json) return { ...DEFAULT_SETTINGS };
  try {
    const saved = JSON.parse(json);
    const merged: Settings = {
      ...DEFAULT_SETTINGS,
      ...saved,
      design: 2,
      keymaps: saved.design === 2 ? { ...saved.keymaps } : {},
      graph: { ...DEFAULT_SETTINGS.graph, ...saved.graph },
    };
    merged.planner = normalizePlanner(saved.planner);
    merged.github = normalizeGitHub(saved.github);
    if (saved.design !== 2 || !isPalette(merged.folderColors))
      merged.folderColors = DEFAULT_SETTINGS.folderColors;
    const names = [merged.diaryNames]
      .flat()
      .filter((n) => typeof n === "string" && !formatProblem(n));
    merged.diaryNames = names.length ? names : DEFAULT_SETTINGS.diaryNames;
    if (typeof merged.vaultName !== "string") merged.vaultName = "";
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
