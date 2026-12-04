/** What the character is doing. The avatar plays a matching animation. */
export type Activity =
  "idle" | "walk" | "sit" | "lie" | "read" | "play" | "wave" | "dance" | "stretch" | "look";

export interface PoseInput {
  activity: Activity;
  /** Seconds since start. */
  t: number;
  /** Seconds since the current activity started. */
  since: number;
  /** Walk cycle phase in radians (unused by the kit character, kept for Blender models). */
  phase: number;
  /** 0..1, how loud the music is (for dancing). */
  beat?: number;
}

/** Activities that sit on something. */
export const SEATED: readonly Activity[] = ["sit", "read", "play"];

/** How long one-off moves last, in seconds. */
export const EMOTE_SECONDS: Partial<Record<Activity, number>> = {
  wave: 2.4,
  stretch: 3,
  look: 4.4,
};

/** Fraction to move towards a target this frame, for a smooth change at `rate` per second. */
export function smoothing(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}
