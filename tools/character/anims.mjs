/**
 * Retargets Quaternius UAL animations (Unreal-style bone names) onto the
 * Decentraland skeleton (Mixamo-style "Avatar_" names) and bakes them as
 * Three.js AnimationClip JSON.
 */
import { readFileSync } from "node:fs";
import {
  AnimationClip,
  AnimationMixer,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

/** Our clip name → [library, source clip, mode]. "hold" keeps only the last frame. */
export const CLIPS = {
  idle: [1, "Idle_Loop"],
  walk: [1, "Walk_Loop"],
  sit: [1, "Sitting_Idle_Loop"],
  read: [1, "Sitting_Idle02_Loop"],
  play: [1, "Sitting_Talking_Loop"],
  nod: [1, "Sitting_Nodding_Loop"],
  lie: [2, "IdleToLay", "hold"],
  dance: [1, "Dance_Loop"],
  look: [1, "Idle_LookAround_Loop"],
  fold: [2, "Idle_FoldArms_Loop"],
  cheer: [1, "Celebration"],
  interact: [1, "Interact"],
  yes: [2, "Yes"],
};

const FPS = 24;
const SIDE = { l: "Left", r: "Right" };
const LIMBS = {
  clavicle: "Shoulder",
  upperarm: "Arm",
  lowerarm: "ForeArm",
  hand: "Hand",
  thigh: "UpLeg",
  calf: "Leg",
  foot: "Foot",
  ball: "ToeBase",
};
const SPINE = {
  pelvis: "Hips",
  spine_01: "Spine",
  spine_02: "Spine1",
  spine_03: "Spine2",
  neck_01: "Neck",
  Head: "Head",
};

/** UAL bone name → Decentraland bone name, or null when it has no match. */
export function boneFor(name) {
  if (SPINE[name]) return "Avatar_" + SPINE[name];
  const limb = name.match(/^([a-z]+)_([lr])$/);
  if (limb && LIMBS[limb[1]]) return `Avatar_${SIDE[limb[2]]}${LIMBS[limb[1]]}`;
  const finger = name.match(/^(thumb|index|middle|ring|pinky)_0([1-3])_([lr])$/);
  if (finger) {
    const f = finger[1][0].toUpperCase() + finger[1].slice(1);
    return `Avatar_${SIDE[finger[3]]}Hand${f}${finger[2]}`;
  }
  return null;
}

function bones(root) {
  const out = {};
  root.traverse((o) => {
    if (o.isBone) out[o.name] = o;
  });
  return out;
}

const depth = (o) => (o.parent ? depth(o.parent) + 1 : 0);
const worldQ = (o) => o.getWorldQuaternion(new Quaternion());
const round = (v) => Math.round(v * 1e3) / 1e3;

/**
 * Bakes `clip` from the source rig onto the target rig. Each target bone gets
 * the source bone's rotation relative to the T-pose (`ref`), and the hips move
 * by the source's hip motion scaled to the target's leg length.
 */
export function retarget(src, tgt, clip, ref, hold = false) {
  const sb = bones(src);
  const tb = bones(tgt);
  const pairs = Object.keys(sb)
    .map((name) => [sb[name], tb[boneFor(name)]])
    .filter(([, t]) => t)
    .sort((a, b) => depth(a[1]) - depth(b[1]));
  const mixer = new AnimationMixer(src);
  const pose = mixer.clipAction(ref).play();
  mixer.setTime(0);
  src.updateMatrixWorld(true);
  const srcRest = new Map(pairs.map(([s]) => [s, worldQ(s).invert()]));
  pose.stop();
  tgt.updateMatrixWorld(true);
  const tgtRest = new Map(pairs.map(([, t]) => [t, worldQ(t)]));
  const restLocal = new Map(pairs.map(([, t]) => [t, t.quaternion.clone()]));
  const hipS = sb.pelvis;
  const hipT = tb.Avatar_Hips;
  const restPos = hipT.position.clone();
  const hipRestS = hipS.getWorldPosition(new Vector3());
  const scale = hipT.getWorldPosition(new Vector3()).y / hipRestS.y;

  mixer.clipAction(clip).play();
  const frames = hold ? 1 : Math.max(2, Math.round(clip.duration * FPS) + 1);
  const times = [];
  const rot = new Map(pairs.map(([, t]) => [t, []]));
  const pos = [];
  for (let i = 0; i < frames; i++) {
    const time = hold ? clip.duration - 1e-3 : (i / (frames - 1)) * clip.duration;
    times.push(hold ? 0 : round(time));
    mixer.setTime(time);
    src.updateMatrixWorld(true);
    for (const [s, t] of pairs) {
      const world = worldQ(s).multiply(srcRest.get(s)).multiply(tgtRest.get(t));
      t.quaternion.copy(worldQ(t.parent).invert().multiply(world));
      t.updateMatrixWorld(true);
      rot.get(t).push(...t.quaternion.toArray().map(round));
    }
    const move = hipS.getWorldPosition(new Vector3()).sub(hipRestS).multiplyScalar(scale);
    const local = move
      .applyQuaternion(worldQ(hipT.parent).invert())
      .divide(hipT.parent.getWorldScale(new Vector3()));
    pos.push(...restPos.clone().add(local).toArray().map(round));
  }
  for (const [, t] of pairs) t.quaternion.copy(restLocal.get(t));
  const tracks = pairs.map(
    ([, t]) => new QuaternionKeyframeTrack(`${t.name}.quaternion`, times, rot.get(t)),
  );
  tracks.push(new VectorKeyframeTrack(`${hipT.name}.position`, times, pos));
  return new AnimationClip(clip.name, hold ? 0 : clip.duration, tracks).optimize();
}

async function load(path) {
  const buf = readFileSync(path);
  const data = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Promise((ok, fail) =>
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(data, "", ok, fail),
  );
}

/** All our clips, baked for the body in `bodyGlb`, as AnimationClip JSON keyed by our names. */
export async function bakeClips(bodyGlb, ual1, ual2) {
  const body = (await load(bodyGlb)).scene;
  const libs = { 1: await load(ual1), 2: await load(ual2) };
  const out = {};
  for (const [name, [lib, source, mode]] of Object.entries(CLIPS)) {
    const { scene, animations } = libs[lib];
    const find = (n) => animations.find((a) => a.name === n);
    const clip = retarget(scene, body, find(source), find("A_TPose"), mode === "hold");
    clip.name = name;
    out[name] = AnimationClip.toJSON(clip);
  }
  return out;
}
