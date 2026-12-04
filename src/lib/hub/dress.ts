import type { Settings } from "../app/settings";
import type { FileStore } from "../fs/types";
import { loadModel } from "./assets";
import type { Crew } from "./crew";
import { DEFAULT_PETS } from "./pets/look";

type CrewSettings = Pick<Settings, "hubCharacter" | "pet" | "avatar" | "pets">;

/** Dresses the character: the built-in look, or your Blender model if one is chosen. */
export async function dressCharacter(crew: Crew, s: CrewSettings, store: FileStore | null) {
  if (s.hubCharacter === "builtin" || !store) return crew.setLook(s.avatar);
  try {
    const model = await loadModel(store, "characters", s.hubCharacter);
    crew.character.useModel(model.scene, model.animations);
  } catch {
    crew.setLook(s.avatar); // the model is gone or broken: fall back to the built-in one
  }
}

/** Builds the pets. A Blender pet, if chosen, replaces the first one. */
export async function dressPets(crew: Crew, s: CrewSettings, store: FileStore | null) {
  const custom = s.pet !== "builtin" && store;
  crew.setPets(custom && !s.pets.length ? DEFAULT_PETS : s.pets);
  if (!custom) return;
  try {
    const model = await loadModel(store, "pets", s.pet);
    crew.pets[0]?.useModel(model.scene);
  } catch {
    // Keep the built-in pet.
  }
}
