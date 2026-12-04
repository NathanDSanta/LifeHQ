import { Group } from "three";
import { smoothing } from "../avatar/pose";
import { ellipsoid, joint, limb, shell } from "../shapes";
import { furMat, plainMat } from "./fur";
import type { PetStyle } from "./look";
import { ears, eyes, tailChain } from "./parts";
import type { PetBody, PetFrame, PetMood } from "./types";

/** Shape of a four-legged pet, in metres. */
export interface QuadSpec {
  length: number;
  bodyR: number;
  legLen: number;
  legR: number;
  headR: number;
  snout: number;
  ears: "pointy" | "floppy" | "long" | "round" | "none";
  earSize: number;
  tail: "curl" | "straight" | "stub" | "fluffy" | "puff" | "none";
  tailLen: number;
  gait: "walk" | "hop" | "scurry" | "crawl";
  speed: number;
  shell?: boolean;
  /** Sits up on its back legs, like a hamster or bunny. */
  sitsUp?: boolean;
}

interface Parts {
  torso: Group;
  head: Group;
  eyes: Group;
  legs: Group[]; // front-left, front-right, back-left, back-right
  tail: Group[];
  earPivots: Group[];
  baseY: number;
}

export function buildQuadruped(spec: QuadSpec, style: PetStyle): PetBody {
  const parts = buildParts(spec, style);
  const root = new Group();
  root.add(parts.torso, ...parts.legs);
  const anim = new QuadAnimator(spec, parts);
  const neck = spec.shell ? undefined : parts.head;
  return { root, speed: spec.speed, animate: (f) => anim.step(f), neck };
}

function buildParts(spec: QuadSpec, style: PetStyle): Parts {
  const coat = furMat(style);
  const extremity = style.points ? plainMat(style.accent) : plainMat(style.base);
  const paws = plainMat(style.points ? style.accent : style.belly);
  const baseY = spec.legLen + spec.bodyR * 0.75;
  const torso = joint(0, baseY, 0);
  if (spec.shell) addShell(torso, spec, style);
  else torso.add(ellipsoid(spec.bodyR * 0.95, spec.bodyR, spec.length / 2, coat));
  const head = buildHead(spec, style, extremity);
  torso.add(head.group);
  const tail = buildTail(spec, style, extremity);
  if (tail.length) torso.add(tail[0]);
  const legs = buildLegs(spec, baseY, paws, style.points ? extremity : plainMat(style.base));
  return { torso, head: head.group, eyes: head.eyes, legs, tail, earPivots: head.earPivots, baseY };
}

function addShell(torso: Group, spec: QuadSpec, style: PetStyle) {
  const top = shell(1, furMat({ ...style, belly: style.base }, false), {
    thetaLength: Math.PI / 2,
  });
  top.scale.set(spec.bodyR * 1.15, spec.bodyR * 1.1, spec.length * 0.6);
  torso.add(
    top,
    ellipsoid(spec.bodyR * 1.1, spec.bodyR * 0.25, spec.length * 0.58, plainMat(style.belly)),
  );
}

function buildHead(spec: QuadSpec, style: PetStyle, extremity: ReturnType<typeof plainMat>) {
  const r = spec.headR;
  const group = joint(0, spec.bodyR * 0.55, (spec.length / 2) * 0.85);
  const face = new Group();
  face.position.set(0, r * 0.45, r * 0.35);
  face.add(ellipsoid(r, r * 0.92, r * 0.95, furMat(style, false)));
  if (spec.snout > 0) {
    const s = spec.snout;
    face.add(
      ellipsoid(r * 0.45, r * 0.36, r * 0.45 * s, extremity, 0, -r * 0.25, r * (0.7 + 0.15 * s)),
    );
    face.add(
      ellipsoid(
        r * 0.13,
        r * 0.1,
        r * 0.1,
        plainMat("#2a1d1a", 0.4),
        0,
        -r * 0.12,
        r * (1 + 0.35 * s),
      ),
    );
  }
  const eyeGroup = eyes(style.eye, r * 0.17, r * 0.42, r * 0.15, r * 0.8);
  face.add(eyeGroup);
  const earGroup = ears(spec.ears, r, spec.earSize, extremity, plainMat("#ffb6c8"));
  face.add(earGroup);
  group.add(face);
  const earPivots = earGroup.children.filter((c) => c.userData.earPivot) as Group[];
  return { group, eyes: eyeGroup, earPivots };
}

function buildTail(
  spec: QuadSpec,
  style: PetStyle,
  extremity: ReturnType<typeof plainMat>,
): Group[] {
  const mount = joint(0, spec.bodyR * 0.3, (-spec.length / 2) * 0.92);
  const material = style.points ? extremity : plainMat(style.base);
  if (spec.tail === "none") return [];
  if (spec.tail === "stub" || spec.tail === "puff") {
    const r = spec.tail === "puff" ? spec.bodyR * 0.35 : spec.bodyR * 0.2;
    mount.add(ellipsoid(r, r, r, spec.tail === "puff" ? plainMat(style.belly) : material));
    return [mount];
  }
  const radius = spec.tail === "fluffy" ? spec.bodyR * 0.28 : spec.bodyR * 0.16;
  const chain = tailChain(5, spec.tailLen, radius, material);
  mount.add(chain[0]);
  return [mount, ...chain];
}

function buildLegs(
  spec: QuadSpec,
  baseY: number,
  paws: ReturnType<typeof plainMat>,
  coat: ReturnType<typeof plainMat>,
) {
  const legs: Group[] = [];
  const x = spec.bodyR * 0.55;
  const z = spec.length * 0.3;
  const top = baseY - spec.bodyR * 0.35;
  for (const [sx, sz] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    const leg = joint(sx * x, top, sz * z, limb(top - spec.legR, spec.legR, coat));
    leg.add(
      ellipsoid(
        spec.legR * 1.25,
        spec.legR * 0.8,
        spec.legR * 1.5,
        paws,
        0,
        -top + spec.legR * 0.7,
        spec.legR * 0.4,
      ),
    );
    if (spec.shell) leg.rotation.z = sx * 0.35;
    legs.push(leg);
  }
  return legs;
}

/** Turns moods into motion: gaits, sitting, sleeping, tail wags and blinks. */
class QuadAnimator {
  private phase = 0;
  private blinkIn = 2;
  private pose = { sleep: 0, sit: 0 };

  constructor(
    private spec: QuadSpec,
    private p: Parts,
  ) {}

  step(f: PetFrame) {
    const moving = f.mood === "walk";
    this.phase += moving ? f.dt * this.spec.speed * (this.spec.gait === "scurry" ? 16 : 9) : 0;
    this.settle(f);
    this.moveLegs(f.mood);
    this.moveBody(f);
    this.moveHead(f);
    this.moveTail(f);
    this.blink(f);
  }

  /** Eases between standing, sitting and sleeping. */
  private settle(f: PetFrame) {
    const k = smoothing(6, f.dt);
    const sit = f.mood === "sit" ? 1 : 0;
    const sleep = f.mood === "sleep" ? 1 : 0;
    this.pose.sit += (sit - this.pose.sit) * k;
    this.pose.sleep += (sleep - this.pose.sleep) * k;
  }

  private moveLegs(mood: PetMood) {
    const { gait } = this.spec;
    const swing = mood === "walk" ? (gait === "crawl" ? 0.35 : 0.6) : 0;
    const hop = gait === "hop";
    const offsets = hop ? [0, 0, Math.PI / 2, Math.PI / 2] : [0, Math.PI, Math.PI, 0];
    const { sit, sleep } = this.pose;
    const sitBack = this.spec.sitsUp ? -1.4 : -1.2;
    this.p.legs.forEach((leg, i) => {
      const walk = Math.sin(this.phase + offsets[i]) * swing * (hop ? 1.2 : 1);
      const front = i < 2;
      const sitting = front ? (this.spec.sitsUp ? -1.3 : 0.55) * sit : sitBack * sit;
      leg.rotation.x = walk * (1 - sit) + sitting - 1.35 * sleep;
      leg.scale.y = 1 - 0.5 * sleep;
    });
  }

  private moveBody(f: PetFrame) {
    const { sit, sleep } = this.pose;
    const { torso, baseY } = this.p;
    const hopLift =
      this.spec.gait === "hop" && f.mood === "walk" ? Math.max(0, Math.sin(this.phase)) * 0.12 : 0;
    const bob = f.mood === "walk" ? Math.abs(Math.sin(this.phase)) * 0.015 : 0;
    const happy = f.mood === "happy" ? Math.abs(Math.sin(f.t * 9)) * 0.03 : 0;
    const breathe = 1 + Math.sin(f.t * (sleep > 0.5 ? 1.6 : 2.6)) * 0.025;
    const sitPitch = this.spec.sitsUp ? -1.0 : -0.5;
    torso.rotation.x =
      sitPitch * sit +
      (this.spec.gait === "hop" ? -Math.cos(this.phase) * 0.15 * (f.mood === "walk" ? 1 : 0) : 0);
    torso.position.y =
      baseY -
      (baseY - this.spec.bodyR * 0.85) * sleep -
      this.spec.bodyR * 0.25 * sit +
      hopLift +
      bob +
      happy;
    torso.scale.set(1, breathe, 1);
  }

  private moveHead(f: PetFrame) {
    const { sleep } = this.pose;
    const look = Math.sin(f.t * 0.45) * 0.45 + Math.sin(f.t * 1.3) * 0.1;
    const tilt = f.mood === "happy" ? Math.sin(f.t * 3) * 0.25 : 0;
    this.p.head.rotation.set(
      0.45 * sleep - 0.1 * this.pose.sit,
      f.mood === "walk" ? 0 : look * (1 - sleep) + 0.6 * sleep,
      tilt,
    );
    for (const ear of this.p.earPivots)
      ear.rotation.x = f.mood === "walk" ? 0.5 : 0.1 + Math.sin(f.t * 1.7) * 0.05;
  }

  private moveTail(f: PetFrame) {
    const [mount, ...chain] = this.p.tail;
    if (!mount) return;
    const { tail } = this.spec;
    const wagSpeed = f.mood === "happy" ? 18 : f.mood === "walk" ? 8 : 2;
    const wag =
      Math.sin(f.t * wagSpeed) * (f.mood === "happy" ? 0.6 : 0.25) * (1 - this.pose.sleep);
    if (!chain.length) {
      mount.rotation.y = wag;
      return;
    }
    const base = tail === "curl" ? 2.7 : f.mood === "walk" ? 2.2 : 1.2;
    mount.rotation.set(0, wag, 0);
    chain[0].rotation.x = base - 0.8 * this.pose.sleep;
    chain.slice(1).forEach((seg, i) => {
      const curl = tail === "curl" ? 0.75 : 0.18;
      seg.rotation.x = curl + Math.sin(f.t * 2 + i) * 0.08;
      seg.rotation.z = this.pose.sleep * 0.5;
    });
  }

  private blink(f: PetFrame) {
    this.blinkIn -= f.dt;
    if (this.blinkIn < 0) this.blinkIn = 2 + Math.random() * 4;
    const closed = this.pose.sleep > 0.5 || this.blinkIn < 0.12;
    this.p.eyes.scale.y = closed ? 0.12 : 1;
  }
}
