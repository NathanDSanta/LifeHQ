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
  hubCharacter: string;
  pet: string;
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
  hubCharacter: "capsule",
  pet: "blob",
  vimMode: true,
  lineNumbers: "relative",
  banners: "all",
  keymaps: { leader: {}, ctrl: {} },
  calendarView: "week",
  sidebarOpen: true,
  sidebarTab: "files",
  profile: { id: "", name: "", color: "#8b7bff" },
};

/** Reads saved settings, filling anything missing or broken with defaults. */
export function parseSettings(json: string | null): Settings {
  if (!json) return withProfileId({ ...DEFAULT_SETTINGS });
  try {
    const saved = JSON.parse(json) as Partial<Settings>;
    return withProfileId({
      ...DEFAULT_SETTINGS,
      ...saved,
      keymaps: { leader: {}, ctrl: {}, ...saved.keymaps },
      profile: { ...DEFAULT_SETTINGS.profile, ...saved.profile },
    });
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
