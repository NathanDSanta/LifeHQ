import { Group } from "three";
import { smoothing } from "../avatar/pose";
import { cone, ellipsoid, joint, limb } from "../shapes";
import { plainMat } from "./fur";
import type { PetStyle } from "./look";
import { eyes } from "./parts";
import type { PetBody, PetFrame } from "./types";

const LEG = 0.07;

/** A little bird that hops after you, bobs its head to music and tucks in to sleep. */
export function buildBird(style: PetStyle): PetBody {
  const p = buildParts(style);
  let phase = 0;
  let sleep = 0;
  let flapLeft = 0;
  const animate = (f: PetFrame) => {
    const moving = f.mood === "walk";
    phase += moving ? f.dt * 14 : 0;
    sleep += ((f.mood === "sleep" ? 1 : 0) - sleep) * smoothing(4, f.dt);
    if (Math.random() < f.dt * (moving ? 0.8 : 0.08)) flapLeft = 0.5;
    flapLeft -= f.dt;
    const hop = moving ? Math.max(0, Math.sin(phase)) * 0.06 : 0;
    const bob = f.mood === "happy" ? Math.abs(Math.sin(f.t * 8)) * 0.03 : 0;
    p.body.position.y = LEG + hop;
    p.body.scale.setScalar(1 + sleep * 0.12);
    p.head.position.y = 0.12 - sleep * 0.04 + bob;
    p.head.rotation.set(
      sleep * 0.4,
      sleep * 2.4 + (moving ? 0 : Math.sin(f.t * 0.9) * 0.5),
      f.mood === "idle" ? Math.sin(f.t * 0.6) * 0.3 : 0,
    );
    const flap = flapLeft > 0 ? Math.sin(f.t * 40) * 0.8 + 0.6 : 0;
    p.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * flap));
    p.eyes.scale.y = sleep > 0.5 ? 0.12 : 1;
    p.legs.forEach((leg, i) => (leg.rotation.x = moving ? Math.sin(phase + i) * 0.2 : 0));
  };
  const root = new Group();
  root.add(p.body, ...p.legs);
  root.scale.setScalar(1.35);
  return { root, speed: 2.2, animate };
}

function buildParts(style: PetStyle) {
  const coat = plainMat(style.base);
  const body = joint(0, LEG, 0);
  const torso = ellipsoid(0.075, 0.09, 0.085, coat, 0, 0.06, 0);
  torso.rotation.x = -0.35;
  const belly = ellipsoid(0.062, 0.07, 0.05, plainMat(style.belly), 0, 0.045, 0.04);
  const tail = ellipsoid(0.035, 0.012, 0.1, plainMat(style.wing ?? style.base), 0, 0.02, -0.11);
  tail.rotation.x = 0.4;
  body.add(torso, belly, tail);
  const head = joint(0, 0.12, 0.03);
  head.add(ellipsoid(0.058, 0.058, 0.058, plainMat(style.head ?? style.base)));
  const beak = cone(0.018, 0.045, plainMat("#f0c070"), 0, -0.01, 0.065);
  beak.rotation.x = Math.PI / 2 + 0.3;
  head.add(beak);
  const eyeGroup = eyes(style.eye, 0.012, 0.038, 0.01, 0.045);
  head.add(eyeGroup);
  if (style.id === "cockatiel") {
    for (const s of [-1, 1])
      head.add(ellipsoid(0.014, 0.014, 0.008, plainMat(style.accent), s * 0.048, -0.012, 0.03));
    const crest = cone(0.012, 0.07, plainMat(style.head ?? style.base), 0, 0.07, -0.01);
    crest.rotation.x = -0.5;
    head.add(crest);
  }
  body.add(head);
  const wings = [1, -1].map((s) => {
    const pivot = joint(s * 0.065, 0.1, 0);
    const wing = ellipsoid(0.018, 0.065, 0.07, plainMat(style.wing ?? style.base), 0, -0.05, -0.01);
    pivot.add(wing);
    body.add(pivot);
    return pivot;
  });
  const legs = [1, -1].map((s) =>
    joint(s * 0.025, LEG, 0, limb(LEG - 0.006, 0.006, plainMat("#d79a6a"))),
  );
  return { body, head, eyes: eyeGroup, wings, legs };
}
