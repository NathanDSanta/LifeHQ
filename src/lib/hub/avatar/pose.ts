/**
 * Procedural animation for the built-in character, as plain maths so it is easy
 * to test. A pose is a set of joint rotations (radians) plus a lift and tilt of
 * the whole body. Signs: the character faces +z and its left side is +x.
 * Negative x on a hip or shoulder swings the limb forward.
 */
export const JOINTS = [
  "hips",
  "spine",
  "chest",
  "neck",
  "head",
  "shoulderL",
  "shoulderR",
  "elbowL",
  "elbowR",
  "hipL",
  "hipR",
  "kneeL",
  "kneeR",
  "ankleL",
  "ankleR",
] as const;

export type Joint = (typeof JOINTS)[number];
export type Euler3 = [number, number, number];

export interface Pose {
  joints: Partial<Record<Joint, Euler3>>;
  /** Raises or lowers the whole body, in metres. */
  lift: number;
  /** Tips the whole body forward (+) or onto its back (-π/2). */
  pitch: number;
}

export type Activity =
  "idle" | "walk" | "sit" | "lie" | "read" | "play" | "wave" | "dance" | "stretch" | "look";

export interface PoseInput {
  activity: Activity;
  /** Seconds since start. */
  t: number;
  /** Seconds since the current activity started. */
  since: number;
  /** Walk cycle phase in radians. */
  phase: number;
  /** Seat height for sitting, in metres. */
  seat?: number;
  /** 0..1, how loud the music is (for dancing). */
  beat?: number;
}

const { sin, cos, abs, PI, min, max } = Math;
const relaxedArms = (spread = 0.07): Pose["joints"] => ({
  shoulderL: [0.05, 0, spread],
  shoulderR: [0.05, 0, -spread],
  elbowL: [-0.15, 0, 0],
  elbowR: [-0.15, 0, 0],
});

export function idlePose(t: number): Pose {
  const breath = sin(t * 1.6);
  const sway = sin(t * 0.7);
  return {
    lift: 0,
    pitch: 0,
    joints: {
      ...relaxedArms(0.07 + breath * 0.015),
      hips: [0, 0, sway * 0.025],
      spine: [0, 0, -sway * 0.015],
      chest: [breath * 0.02, 0, 0],
      head: [-0.12 + sin(t * 0.5) * 0.04, sin(t * 0.31) * 0.12, -sway * 0.03],
      hipL: [0, 0, -sway * 0.02],
      hipR: [0, 0, -sway * 0.02],
    },
  };
}

export function walkPose(phase: number): Pose {
  const s = sin(phase);
  const c = cos(phase);
  return {
    lift: abs(c) * 0.035,
    pitch: 0.04,
    joints: {
      hips: [0, s * 0.12, 0],
      spine: [0.04, -s * 0.1, 0],
      chest: [0, -s * 0.05, 0],
      head: [-0.1, s * 0.06, 0],
      hipL: [-s * 0.55, 0, 0],
      hipR: [s * 0.55, 0, 0],
      kneeL: [Math.max(0, c) * 0.9 + 0.08, 0, 0],
      kneeR: [Math.max(0, -c) * 0.9 + 0.08, 0, 0],
      ankleL: [s * 0.2, 0, 0],
      ankleR: [-s * 0.2, 0, 0],
      shoulderL: [s * 0.5, 0, 0.08],
      shoulderR: [-s * 0.5, 0, -0.08],
      elbowL: [-0.35 - Math.max(0, s) * 0.3, 0, 0],
      elbowR: [-0.35 - Math.max(0, -s) * 0.3, 0, 0],
    },
  };
}

export function sitPose(t: number): Pose {
  const breath = sin(t * 1.4);
  return {
    lift: 0,
    pitch: 0,
    joints: {
      spine: [-0.08, 0, 0],
      chest: [breath * 0.02, 0, 0],
      head: [-0.08 + sin(t * 0.4) * 0.05, sin(t * 0.27) * 0.2, 0],
      hipL: [-PI / 2, 0, 0.06],
      hipR: [-PI / 2, 0, -0.06],
      kneeL: [PI / 2, 0, 0],
      kneeR: [PI / 2, 0, 0],
      shoulderL: [-0.35, 0, 0.12],
      shoulderR: [-0.35, 0, -0.12],
      elbowL: [-0.6, 0, 0],
      elbowR: [-0.6, 0, 0],
    },
  };
}

/** Sitting with a book held up in both hands, eyes on the page, turning one now and then. */
export function readPose(t: number): Pose {
  const base = sitPose(t);
  const turn = max(0, sin(t * 0.35)) ** 12; // a page turn every so often
  return {
    ...base,
    joints: {
      ...base.joints,
      head: [0.38, sin(t * 0.6) * 0.05, 0],
      shoulderL: [-0.95, 0, 0.32 + turn * 0.25],
      shoulderR: [-0.95, 0, -0.32],
      elbowL: [-1.25, 0, 0],
      elbowR: [-1.25, 0, 0],
    },
  };
}

/** Sitting forward and teasing the pet with one hand. */
export function playPose(t: number): Pose {
  const base = sitPose(t);
  const tease = sin(t * 5);
  return {
    ...base,
    joints: {
      ...base.joints,
      spine: [0.25, 0, 0],
      head: [0.45, sin(t * 1.3) * 0.25, 0],
      shoulderR: [-1.0 + tease * 0.15, 0, -0.25 + tease * 0.2],
      elbowR: [-0.3, 0, 0],
      shoulderL: [-0.4, 0, 0.15],
    },
  };
}

export function liePose(t: number): Pose {
  const breath = sin(t * 0.9);
  return {
    lift: 0,
    pitch: -PI / 2,
    joints: {
      chest: [breath * 0.03, 0, 0],
      head: [0, 0.3, 0],
      shoulderL: [0, 0, 0.15],
      shoulderR: [-0.5, 0, -0.1],
      elbowL: [-0.2, 0, 0],
      elbowR: [-1.6, 0, 0],
      hipL: [-0.15, 0, 0.05],
      hipR: [0.05, 0, -0.05],
      kneeL: [0.35, 0, 0],
      kneeR: [0.1, 0, 0],
    },
  };
}

export function wavePose(t: number, since: number): Pose {
  const base = idlePose(t);
  const raise = min(1, since * 4);
  return {
    ...base,
    joints: {
      ...base.joints,
      head: [-0.18, 0, 0.12],
      shoulderR: [-0.3 * raise, 0, -2.5 * raise],
      elbowR: [0, sin(since * 12) * 0.5 * raise, 0],
      chest: [0, 0, 0.05 * raise],
    },
  };
}

export function stretchPose(since: number): Pose {
  const up = sin(min(PI, since * 1.6));
  return {
    lift: up * 0.03,
    pitch: 0,
    joints: {
      spine: [-0.12 * up, 0, 0],
      chest: [-0.1 * up, 0, 0],
      head: [-0.3 * up, 0, 0],
      shoulderL: [-0.2 * up, 0, 2.8 * up + 0.07],
      shoulderR: [-0.2 * up, 0, -2.8 * up - 0.07],
      elbowL: [-0.3 * up, 0, 0],
      elbowR: [-0.3 * up, 0, 0],
    },
  };
}

export function lookPose(t: number, since: number): Pose {
  const base = idlePose(t);
  const turn = sin(min(2 * PI, since * 1.4)) * 0.7;
  return { ...base, joints: { ...base.joints, head: [-0.1, turn, 0], chest: [0, turn * 0.2, 0] } };
}

export function dancePose(t: number, beat = 0.5): Pose {
  const b = t * 7.5;
  const energy = 0.6 + beat * 0.6;
  const bounce = abs(sin(b)) * 0.06 * energy;
  const side = sin(b / 2);
  return {
    lift: bounce,
    pitch: 0,
    joints: {
      hips: [0, side * 0.25, side * 0.08 * energy],
      spine: [0, 0, -side * 0.1],
      chest: [0, -side * 0.2, 0],
      head: [sin(b) * 0.12, side * 0.2, -side * 0.15],
      shoulderL: [-0.4, 0, 1.2 + side * 0.9 * energy],
      shoulderR: [-0.4, 0, -1.2 + side * 0.9 * energy],
      elbowL: [-1.2, 0, 0],
      elbowR: [-1.2, 0, 0],
      hipL: [-0.15 * Math.max(0, side), 0, 0.05],
      hipR: [0.15 * Math.min(0, side), 0, -0.05],
      kneeL: [0.3 * Math.max(0, side) + bounce * 2, 0, 0],
      kneeR: [-0.3 * Math.min(0, side) + bounce * 2, 0, 0],
    },
  };
}

/** The pose for what the character is doing right now. */
export function poseFor(input: PoseInput): Pose {
  const { t, since } = input;
  switch (input.activity) {
    case "walk":
      return walkPose(input.phase);
    case "sit":
      return sitPose(t);
    case "lie":
      return liePose(t);
    case "read":
      return readPose(t);
    case "play":
      return playPose(t);
    case "wave":
      return wavePose(t, since);
    case "stretch":
      return stretchPose(since);
    case "look":
      return lookPose(t, since);
    case "dance":
      return dancePose(t, input.beat);
    default:
      return idlePose(t);
  }
}

/** How long one-off moves last, in seconds. Others go on until something changes. */
export const EMOTE_SECONDS: Partial<Record<Activity, number>> = {
  wave: 2.2,
  stretch: 2.2,
  look: 4.4,
};

/** Moves `current` part of the way to `target` for smooth changes. `k` is 0..1. */
export function blendPose(current: Pose, target: Pose, k: number): Pose {
  const joints: Pose["joints"] = {};
  for (const j of JOINTS) {
    const a = current.joints[j] ?? [0, 0, 0];
    const b = target.joints[j] ?? [0, 0, 0];
    joints[j] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  return {
    joints,
    lift: current.lift + (target.lift - current.lift) * k,
    pitch: current.pitch + (target.pitch - current.pitch) * k,
  };
}

/** Frame-rate independent smoothing factor: higher `rate` follows faster. */
export function smoothing(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}
