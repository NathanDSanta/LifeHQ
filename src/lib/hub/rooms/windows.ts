import { Group, Mesh, Shape, ShapeGeometry, type BufferGeometry } from "three";
import { SkyView } from "../sky/skyView";
import { box, mat } from "./shapes";
import type { Made } from "./types";

export type WindowKind = "square" | "wide" | "arched" | "round";

const SIZE: Record<WindowKind, [number, number]> = {
  square: [1.15, 1.1],
  wide: [1.9, 0.9],
  arched: [1, 1.45],
  round: [1.15, 1.15],
};
const FRAME = 0.09;

/**
 * A window on a wall, facing +z with its middle at the origin. The glass shows
 * the live sky, and a soft light comes in through it.
 */
export function makeWindow(kind: WindowKind, space = false, frameColor = "#fbf6ee"): Made {
  const [w, h] = SIZE[kind];
  const sky = new SkyView(space);
  const group = new Group();
  const frame = mat(frameColor);
  const rim = new Mesh(flat(outline(kind, w + FRAME * 2, h + FRAME * 2)), frame);
  rim.position.z = 0.03;
  const glass = new Mesh(flat(outline(kind, w, h)), sky.material);
  glass.position.z = 0.05;
  group.add(rim, glass, ...bars(kind, w, h, frame));
  if (kind !== "round") group.add(box(w + 0.3, 0.05, 0.2, frame, 0, -h / 2 - FRAME - 0.05, 0.1));
  sky.glow.position.set(0, 0, 0.7);
  group.add(sky.glow);
  return { object: group, sky };
}

/** The window's outline, centred: a rectangle, a rectangle with a round top, or a circle. */
function outline(kind: WindowKind, w: number, h: number): Shape {
  const shape = new Shape();
  if (kind === "round") return shape.absarc(0, 0, w / 2, 0, Math.PI * 2);
  const top = kind === "arched" ? h / 2 - w / 2 : h / 2;
  shape
    .moveTo(-w / 2, -h / 2)
    .lineTo(w / 2, -h / 2)
    .lineTo(w / 2, top);
  if (kind === "arched") shape.absarc(0, top, w / 2, 0, Math.PI);
  else shape.lineTo(-w / 2, top);
  return shape.lineTo(-w / 2, -h / 2);
}

/** A flat shape whose picture stretches over all of it. */
function flat(shape: Shape): BufferGeometry {
  const geometry = new ShapeGeometry(shape, 24);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) - min.x) / (max.x - min.x), (uv.getY(i) - min.y) / (max.y - min.y));
  }
  return geometry;
}

/** Glazing bars: a cross, or two uprights on the wide window. */
function bars(kind: WindowKind, w: number, h: number, frame: ReturnType<typeof mat>) {
  const upright = (x: number) => box(0.04, h, 0.03, frame, x, -h / 2, 0.06);
  if (kind === "wide") return [upright(-w / 6), upright(w / 6)];
  const across = box(w, 0.04, 0.03, frame, 0, kind === "arched" ? -0.1 : -0.02, 0.06);
  return [upright(0), across];
}
