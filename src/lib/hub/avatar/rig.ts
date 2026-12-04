import { Bone, Group, Skeleton } from "three";
import type { AvatarLook, Body } from "./look";
import type { Joint } from "./pose";

/** Body measurements in metres, before the height scale is applied. */
export interface Proportions {
  thigh: number;
  shin: number;
  ankle: number;
  upperArm: number;
  forearm: number;
  shoulderX: number;
  hipX: number;
  headR: number;
  /** 0.85 (slim) to 1.2 (heavy): multiplies the girth of everything. */
  girth: number;
}

const BASE: Record<Body, Omit<Proportions, "girth">> = {
  male: {
    thigh: 0.42,
    shin: 0.4,
    ankle: 0.07,
    upperArm: 0.29,
    forearm: 0.26,
    shoulderX: 0.19,
    hipX: 0.09,
    headR: 0.125,
  },
  female: {
    thigh: 0.41,
    shin: 0.38,
    ankle: 0.07,
    upperArm: 0.27,
    forearm: 0.24,
    shoulderX: 0.165,
    hipX: 0.092,
    headR: 0.12,
  },
};

export function proportions(look: AvatarLook): Proportions {
  const base = BASE[look.body];
  return {
    ...base,
    headR: base.headR * (0.9 + look.headSize * 0.2),
    girth: 0.85 + look.build * 0.35,
  };
}

/** Distances up the spine from the hip joint, in metres. */
export const SPINE = { spine: 0.06, chest: 0.2, neck: 0.22, head: 0.045, pelvis: 0.09 };

/** The bones of the character. The animation rotates them; the skin follows. */
export interface Rig {
  root: Group;
  /** Lifted and tipped as a whole, e.g. to lie on a bed. */
  body: Group;
  joints: Record<Joint, Bone>;
  skeleton: Skeleton;
  p: Proportions;
}

function bone(name: string, x = 0, y = 0, z = 0) {
  const b = new Bone();
  b.name = name;
  b.position.set(x, y, z);
  return b;
}

export function buildRig(look: AvatarLook): Rig {
  const p = proportions(look);
  const j = {} as Record<Joint, Bone>;
  j.hips = bone("hips", 0, hipHeight(p), 0);
  j.spine = bone("spine", 0, SPINE.spine, 0);
  j.chest = bone("chest", 0, SPINE.chest, 0);
  j.neck = bone("neck", 0, SPINE.neck, 0);
  j.head = bone("head", 0, SPINE.head, 0);
  j.hips.add(j.spine);
  j.spine.add(j.chest);
  j.chest.add(j.neck);
  j.neck.add(j.head);
  for (const [side, s] of [
    ["L", 1],
    ["R", -1],
  ] as const)
    addLimbs(j, p, side, s);

  const body = new Group();
  body.add(j.hips);
  const root = new Group();
  root.add(body);
  root.scale.setScalar(0.94 + look.height * 0.12);
  root.updateMatrixWorld(true);
  const skeleton = new Skeleton(Object.values(j));
  return { root, body, joints: j, skeleton, p };
}

function addLimbs(j: Record<Joint, Bone>, p: Proportions, side: "L" | "R", s: number) {
  const shoulder = bone(`shoulder${side}`, s * p.shoulderX * Math.sqrt(p.girth), 0.17, 0);
  const elbow = bone(`elbow${side}`, 0, -p.upperArm, 0);
  shoulder.add(elbow);
  j.chest.add(shoulder);
  const hip = bone(`hip${side}`, s * p.hipX * Math.sqrt(p.girth), -0.04, 0);
  const knee = bone(`knee${side}`, 0, -p.thigh, 0);
  const ankle = bone(`ankle${side}`, 0, -p.shin, 0);
  hip.add(knee);
  knee.add(ankle);
  j.hips.add(hip);
  j[`shoulder${side}`] = shoulder;
  j[`elbow${side}`] = elbow;
  j[`hip${side}`] = hip;
  j[`knee${side}`] = knee;
  j[`ankle${side}`] = ankle;
}

/** Height of the hip joint above the floor, before scaling. */
export function hipHeight(p: Proportions) {
  return p.thigh + p.shin + p.ankle + 0.04;
}
