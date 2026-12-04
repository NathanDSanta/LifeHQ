import { Group } from "three";
import { joint } from "../shapes";
import type { Body } from "./look";
import type { Joint } from "./pose";

/** Body measurements in metres. The whole rig is scaled by the look's height. */
export interface Proportions {
  thigh: number;
  shin: number;
  ankle: number;
  upperArm: number;
  forearm: number;
  shoulderX: number;
  hipX: number;
  headR: number;
  limbR: number;
  armR: number;
}

export const PROPORTIONS: Record<Body, Proportions> = {
  male: {
    thigh: 0.4,
    shin: 0.37,
    ankle: 0.07,
    upperArm: 0.29,
    forearm: 0.26,
    shoulderX: 0.2,
    hipX: 0.09,
    headR: 0.185,
    limbR: 0.075,
    armR: 0.052,
  },
  female: {
    thigh: 0.38,
    shin: 0.36,
    ankle: 0.07,
    upperArm: 0.27,
    forearm: 0.24,
    shoulderX: 0.175,
    hipX: 0.092,
    headR: 0.185,
    limbR: 0.07,
    armR: 0.045,
  },
};

const SPINE_Y = 0.06;
const CHEST_Y = 0.2;
const NECK_Y = 0.22;
const HEAD_Y = 0.06;

/** The bones of the character: empty groups that the animation rotates. */
export interface Rig {
  root: Group;
  /** Lifted and tipped as a whole, e.g. to lie on a bed. */
  body: Group;
  joints: Record<Joint, Group>;
  p: Proportions;
}

export function buildRig(bodyType: Body): Rig {
  const p = PROPORTIONS[bodyType];
  const legLength = p.thigh + p.shin + p.ankle;
  const j = {} as Record<Joint, Group>;

  j.hips = joint(0, legLength, 0);
  j.spine = joint(0, SPINE_Y, 0);
  j.chest = joint(0, CHEST_Y, 0);
  j.neck = joint(0, NECK_Y, 0);
  j.head = joint(0, HEAD_Y, 0);
  j.hips.add(j.spine);
  j.spine.add(j.chest);
  j.chest.add(j.neck);
  j.neck.add(j.head);

  for (const [side, s] of [
    ["L", 1],
    ["R", -1],
  ] as const) {
    const shoulder = joint(s * p.shoulderX, 0.17, 0);
    const elbow = joint(0, -p.upperArm, 0);
    shoulder.add(elbow);
    j.chest.add(shoulder);
    const hip = joint(s * p.hipX, -0.03, 0);
    const knee = joint(0, -p.thigh, 0);
    const ankle = joint(0, -p.shin, 0);
    hip.add(knee);
    knee.add(ankle);
    j.hips.add(hip);
    j[`shoulder${side}`] = shoulder;
    j[`elbow${side}`] = elbow;
    j[`hip${side}`] = hip;
    j[`knee${side}`] = knee;
    j[`ankle${side}`] = ankle;
  }

  const body = new Group();
  body.add(j.hips);
  const root = new Group();
  root.add(body);
  return { root, body, joints: j, p };
}

/** Height of the hip joint above the floor; sitting lowers the body by this much minus the seat. */
export function hipHeight(p: Proportions) {
  return p.thigh + p.shin + p.ankle;
}
