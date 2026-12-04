import { DEFAULT_LOOK, normalizeLook, type AvatarLook } from "../hub/avatar/look";
import { DEFAULT_PETS, normalizePets, type PetLook } from "../hub/pets/look";
import { normalizePanels, type PanelChoice } from "../hub/popups/panels";
import { normalizePlace, type Place } from "../hub/sky/weather";
import type { KeymapOverrides } from "../keys/keymap";

export type CalendarView = "month" | "week" | "workweek" | "day";
export type SidebarTab = "files" | "types" | "music";

/** Your local profile. Multiplayer rooms will use it later; for now it lives in settings. */
export interface Profile {
  id: string;
  name: string;
  color: string;
}

/** Settings saved in the vault at .lifehq/settings.json, so they follow the vault between machines. */
export interface Settings {
  theme: "dark" | "light";
  mode: "normal" | "hub";
  musicFolder: string;
  hubMap: string;
  hubSkin: string;
  /** "builtin" for the character you dress in the hub, or the name of a Blender model. */
  hubCharacter: string;
  /** "builtin" for the pets below, or the name of a Blender model for the first pet. */
  pet: string;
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
  sidebarTab: SidebarTab;
  profile: Profile;
}

export const SETTINGS_PATH = ".lifehq/settings.json";

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  mode: "normal",
  musicFolder: "",
  hubMap: "simple",
  hubSkin: "neon",
  hubCharacter: "builtin",
  pet: "builtin",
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
  sidebarTab: "files",
  profile: { id: "", name: "", color: "#8b7bff" },
};

/** Names used before v0.2 for the built-in character and pet. */
const LEGACY_BUILTIN = ["capsule", "blob"];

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
    };
    merged.avatar = normalizeLook(saved.avatar);
    merged.pets = saved.pets === undefined ? DEFAULT_PETS : normalizePets(saved.pets);
    merged.hubPanels = normalizePanels(saved.hubPanels);
    merged.boardPictures = Array.isArray(saved.boardPictures)
      ? saved.boardPictures.filter((p: unknown) => typeof p === "string")
      : [];
    merged.place = normalizePlace(saved.place);
    if (LEGACY_BUILTIN.includes(merged.hubCharacter)) merged.hubCharacter = "builtin";
    if (LEGACY_BUILTIN.includes(merged.pet)) merged.pet = "builtin";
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
