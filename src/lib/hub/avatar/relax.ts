import { Quaternion, Vector3, type Bone, type Object3D } from "three";
import type { Activity } from "./pose";

/**
 * Hand-made touches on top of the kit animations, so resting poses look
 * relaxed instead of stiff: a bent knee and a hand on the belly when lying
 * down, leaning back into the sofa when sitting, and slow breathing.
 *
 * Turns are given in the body's own directions as it stands or lies:
 * x is its left, y is up from the floor or mattress, z is forwards (towards
 * the feet when lying down).
 */
interface Turn {
  bone: string;
  axis: "x" | "y" | "z";
  degrees: number;
  /** Extra degrees that come and go with each breath. */
  breath?: number;
}

const LIE: Turn[] = [
  { bone: "Avatar_RightUpLeg", axis: "x", degrees: -48 },
  { bone: "Avatar_RightLeg", axis: "x", degrees: 96 },
  { bone: "Avatar_LeftUpLeg", axis: "y", degrees: 7 },
  { bone: "Avatar_LeftArm", axis: "x", degrees: -14, breath: -1.5 },
  { bone: "Avatar_LeftForeArm", axis: "y", degrees: -78 },
  { bone: "Avatar_RightArm", axis: "y", degrees: -28 },
  { bone: "Avatar_RightForeArm", axis: "y", degrees: 30 },
  { bone: "Avatar_Spine1", axis: "x", degrees: 0, breath: -1.6 },
  { bone: "Avatar_Head", axis: "z", degrees: -16 },
];

const SIT: Turn[] = [
  { bone: "Avatar_Spine", axis: "x", degrees: -9, breath: -0.8 },
  { bone: "Avatar_Head", axis: "x", degrees: 5 },
];

const READ: Turn[] = [
  { bone: "Avatar_Spine", axis: "x", degrees: -7, breath: -0.8 },
  { bone: "Avatar_RightUpLeg", axis: "y", degrees: -6 },
];

const TOUCHES: Partial<Record<Activity, Turn[]>> = { lie: LIE, sit: SIT, read: READ };
const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) };
const RAD = Math.PI / 180;
const BREATH_SECONDS = 3.6;

/** What a touch did to a bone, so it can be undone when the animation leaves the bone alone. */
interface Touched {
  animated: Quaternion;
  turned: Quaternion;
}
const touched = new WeakMap<Bone, Touched>();

/** Applies the touches for an activity. Call after the animation has moved the bones. */
export function relax(
  activity: Activity,
  bones: Map<string, Bone>,
  body: Object3D,
  time: number,
  strength: number,
) {
  const breath = Math.sin((time / BREATH_SECONDS) * Math.PI * 2) * 0.5 + 0.5;
  for (const turn of TOUCHES[activity] ?? []) {
    const bone = bones.get(turn.bone);
    if (!bone) continue;
    const angle = (turn.degrees + (turn.breath ?? 0) * breath) * RAD * strength;
    turnBone(bone, body, AXES[turn.axis], angle);
  }
}

const frame = new Quaternion();
const parent = new Quaternion();
const delta = new Quaternion();

/**
 * Turns a bone about an axis given in `body`'s directions, on top of its
 * animated pose. A still animation doesn't write the bone again every frame,
 * so last frame's turn is taken off first.
 */
function turnBone(bone: Bone, body: Object3D, axis: Vector3, angle: number) {
  const last = touched.get(bone);
  if (last && bone.quaternion.equals(last.turned)) bone.quaternion.copy(last.animated);
  const animated = bone.quaternion.clone();
  body.getWorldQuaternion(frame);
  bone.parent!.getWorldQuaternion(parent);
  delta.setFromAxisAngle(axis, angle);
  // The turn in world directions, then in the directions of the bone's parent.
  delta.premultiply(frame).multiply(frame.invert());
  delta.premultiply(parent.clone().invert()).multiply(parent);
  bone.quaternion.premultiply(delta);
  touched.set(bone, { animated, turned: bone.quaternion.clone() });
}
