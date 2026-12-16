import { DEFAULT_LOOK, normalizeLook, type AvatarLook } from "../hub/avatar/look";
import { DEFAULT_PETS, normalizePets, type PetLook } from "../hub/pets/look";
import { normalizePanels, type PanelChoice } from "../hub/popups/panels";
import { normalizeRoom } from "../hub/rooms/choice";
import type { RoomChoice } from "../hub/rooms/types";
import { normalizePlace, type Place } from "../hub/sky/weather";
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

/** Your local profile. Multiplayer rooms will use it later; for now it lives in settings. */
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
  mode: "normal" | "hub";
  musicFolder: string;
  /** The hub room: its theme and the furniture picked for each place. */
  room: RoomChoice;
  avatar: AvatarLook;
  pets: PetLook[];
  /** What each piece of furniture shows when you use it. */
  hubPanels: PanelChoice;
  /** Gallery pictures pinned to the hub's picture board. */
  boardPictures: string[];
  /** Where you are, for the hub window's daylight and weather. Null: guess from the clock. */
  place: Place | null;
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
  mode: "normal",
  musicFolder: "",
  room: { theme: "bedroom", picks: {} },
  avatar: DEFAULT_LOOK,
  pets: DEFAULT_PETS,
  hubPanels: {},
  boardPictures: [],
  place: null,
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
    merged.avatar = normalizeLook(saved.avatar);
    merged.pets = saved.pets === undefined ? DEFAULT_PETS : normalizePets(saved.pets);
    merged.hubPanels = normalizePanels(saved.hubPanels);
    merged.boardPictures = Array.isArray(saved.boardPictures)
      ? saved.boardPictures.filter((p: unknown) => typeof p === "string")
      : [];
    merged.place = normalizePlace(saved.place);
    merged.room = normalizeRoom(saved.room);
    merged.planner = normalizePlanner(saved.planner);
    merged.github = normalizeGitHub(saved.github);
    if (!isPalette(merged.folderColors)) merged.folderColors = DEFAULT_SETTINGS.folderColors;
    if (typeof merged.vaultName !== "string") merged.vaultName = "";
    return withProfileId(merged);
  } catch {
    return withProfileId({ ...DEFAULT_SETTINGS });
  }
}

/** Gives the profile a stable id the first time, so rooms can tell people apart later. */
function withProfileId(settings: Settings): Settings {
  if (settings.profile.id) return settings;
  const id = globalThis.crypto?.randomUUID?.() ?? `p-${Date.now().toString(36)}`;
  return { ...settings, profile: { ...settings.profile, id } };
}
