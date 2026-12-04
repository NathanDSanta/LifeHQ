import type { Group } from "three";

/** What a pet is doing, which picks its animation. */
export type PetMood = "idle" | "walk" | "run" | "sit" | "sleep" | "happy";

export interface PetFrame {
  /** Seconds since start. */
  t: number;
  dt: number;
  mood: PetMood;
}

/** A pet's 3D body and how it moves. */
export interface PetBody {
  root: Group;
  /** Walking and running speed in metres per second. */
  speed: number;
  runSpeed: number;
  /** Settles once the model is loaded and showing. */
  ready: Promise<void>;
  animate: (frame: PetFrame) => void;
  dispose: () => void;
}
