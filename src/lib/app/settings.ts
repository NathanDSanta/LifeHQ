import { DEFAULT_LOOK, normalizeLook, type AvatarLook } from "../hub/avatar/look";
import { DEFAULT_PETS, normalizePets, type PetLook } from "../hub/pets/look";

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
};

/** Names used before v0.2 for the built-in character and pet. */
const LEGACY_BUILTIN = ["capsule", "blob"];

/** Reads saved settings, filling anything missing or broken with defaults. */
export function parseSettings(json: string | null): Settings {
  if (!json) return { ...DEFAULT_SETTINGS };
  try {
    const saved = JSON.parse(json);
    const merged: Settings = { ...DEFAULT_SETTINGS, ...saved };
    merged.avatar = normalizeLook(saved.avatar);
    merged.pets = saved.pets === undefined ? DEFAULT_PETS : normalizePets(saved.pets);
    if (LEGACY_BUILTIN.includes(merged.hubCharacter)) merged.hubCharacter = "builtin";
    if (LEGACY_BUILTIN.includes(merged.pet)) merged.pet = "builtin";
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
