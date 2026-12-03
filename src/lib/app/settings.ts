/** Settings saved in the vault at .lifehq/settings.json, so they follow the vault between machines. */
export interface Settings {
  theme: "dark" | "light";
  mode: "normal" | "hub";
  musicFolder: string;
  hubMap: string;
  hubSkin: string;
  hubCharacter: string;
  pet: string;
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
};

/** Reads saved settings, filling anything missing or broken with defaults. */
export function parseSettings(json: string | null): Settings {
  if (!json) return { ...DEFAULT_SETTINGS };
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(json) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
