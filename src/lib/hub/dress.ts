import type { Settings } from "../app/settings";
import type { Crew } from "./crew";

type CrewSettings = Pick<Settings, "avatar" | "pets">;

/** Dresses the character with the look from settings. */
export function dressCharacter(crew: Crew, s: CrewSettings) {
  crew.setLook(s.avatar);
}

/** Builds the pets from settings. */
export function dressPets(crew: Crew, s: CrewSettings) {
  crew.setPets(s.pets);
}
