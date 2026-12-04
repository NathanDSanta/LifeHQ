import { Group, Mesh, SphereGeometry, type Material } from "three";
import { smoothing } from "../avatar/pose";
import { cone, ellipsoid } from "../shapes";
import { furMat, plainMat } from "./fur";
import type { PetStyle } from "./look";
import { eyes } from "./parts";
import type { PetBody, PetFrame } from "./types";

const SEGMENTS = 16;
const SPACING = 0.055;
const RADIUS = 0.045;

/** A snake: a row of beads that slithers in a wave, lifts its head, and coils up to sleep. */
export function buildSnake(style: PetStyle): PetBody {
  const root = new Group();
  const beads = makeBeads(style);
  root.add(...beads);
  const head = makeHead(style);
  root.add(head.group);
  let phase = 0;
  let coil = 0;
  let raise = 0;
  const animate = (f: PetFrame) => {
    const moving = f.mood === "walk";
    phase += f.dt * (moving ? 11 : 1.2);
    coil += ((f.mood === "sleep" ? 1 : 0) - coil) * smoothing(3, f.dt);
    raise += ((f.mood === "idle" || f.mood === "happy" ? 1 : 0) - raise) * smoothing(4, f.dt);
    const amp = moving ? 0.07 : f.mood === "happy" ? 0.05 : 0.025;
    const points = beads.map((_, i) => mix(wave(i, phase, amp, raise), coiled(i), coil));
    points.forEach(([x, y, z], i) => beads[i].position.set(x, y, z));
    placeHead(head, points, f, coil);
  };
  return { root, speed: 1.7, animate };
}

function makeBeads(style: PetStyle): Mesh[] {
  const coat = furMat(style, false);
  const base = plainMat(style.base);
  const accent = plainMat(style.accent);
  return Array.from({ length: SEGMENTS }, (_, i) => {
    const r = radiusAt(i);
    const material: Material = style.pattern === "bands" ? (i % 3 === 1 ? accent : base) : coat;
    const bead = new Mesh(new SphereGeometry(r, 16, 12), material);
    bead.castShadow = true;
    bead.scale.y = 0.8;
    return bead;
  });
}

function radiusAt(i: number) {
  const t = i / (SEGMENTS - 1);
  return RADIUS * (t < 0.15 ? 0.85 + t : 1 - Math.pow(t, 2) * 0.75);
}

type Point = [number, number, number];

function wave(i: number, phase: number, amp: number, raise: number): Point {
  const lift = i < 4 ? (4 - i) * 0.028 * raise : 0;
  const x = Math.sin(phase - i * 0.6) * amp * Math.min(1, 0.3 + i / 4);
  return [x, radiusAt(i) * 0.8 + lift, -i * SPACING];
}

function coiled(i: number): Point {
  const k = SEGMENTS - 1 - i; // tail on the outside
  const angle = k * 0.62;
  const r = 0.05 + k * 0.011;
  return [Math.cos(angle) * r, radiusAt(i) * 0.8 + (i < 2 ? 0.03 : 0), Math.sin(angle) * r - 0.2];
}

function mix(a: Point, b: Point, k: number): Point {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

interface SnakeHead {
  group: Group;
  eyes: Group;
  tongue: Group;
}

function makeHead(style: PetStyle): SnakeHead {
  const group = new Group();
  group.add(ellipsoid(0.055, 0.04, 0.075, plainMat(style.base), 0, 0, 0.02));
  const eyeGroup = eyes(style.eye, 0.012, 0.035, 0.018, 0.045);
  eyeGroup.rotation.y = 0;
  group.add(eyeGroup);
  const tongue = new Group();
  const fork = cone(0.006, 0.06, plainMat("#e53950"), 0, 0, 0.03);
  fork.rotation.x = Math.PI / 2;
  tongue.add(fork);
  tongue.position.set(0, -0.01, 0.08);
  group.add(tongue);
  return { group, eyes: eyeGroup, tongue };
}

function placeHead(head: SnakeHead, points: Point[], f: PetFrame, coil: number) {
  const [x0, y0, z0] = points[0];
  const [x1, , z1] = points[1];
  head.group.position.set(x0, y0 + 0.01, z0 + 0.02);
  head.group.rotation.y = Math.atan2(x0 - x1, z0 - z1);
  head.eyes.scale.y = coil > 0.5 ? 0.15 : 1;
  const flick = f.mood !== "sleep" && Math.sin(f.t * 1.3) > 0.85;
  head.tongue.scale.setScalar(flick ? 1 + Math.sin(f.t * 40) * 0.3 : 0.001);
}
