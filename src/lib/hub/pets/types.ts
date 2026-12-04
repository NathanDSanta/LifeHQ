import type { Group } from "three";

/** What a pet is doing, which picks its animation. */
export type PetMood = "idle" | "walk" | "sit" | "sleep" | "happy";

export interface PetFrame {
  /** Seconds since start. */
  t: number;
  dt: number;
  mood: PetMood;
}

/** A pet's 3D body and how it moves. */
export interface PetBody {
  root: Group;
  /** Walking speed in metres per second. */
  speed: number;
  animate: (frame: PetFrame) => void;
  /** Where a collar goes, for pets that can wear one. */
  neck?: Group;
}
