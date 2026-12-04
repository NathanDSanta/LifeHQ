import {
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  PointLight,
  Vector3,
  type MeshStandardMaterial,
} from "three";
import { box, floorTexture, mat } from "../shapes";
import type { Anchor, SlotId } from "../types";

/** Floors, walls and ground shared by the themes. All rooms are open towards the camera. */

export const WALL = 0.18;

export interface SquareShell {
  size: number;
  height: number;
  floor: MeshStandardMaterial;
  wall: MeshStandardMaterial;
  pattern?: "planks" | "tiles";
}

/** A square floor with the two back walls (on -x and -z) and a skirting board. */
export function squareShell({ size, height, floor, wall, pattern = "planks" }: SquareShell) {
  const half = size / 2;
  const shell = new Group();
  floor.map = floorTexture(pattern, size);
  const ground = box(size, 0.2, size, floor, 0, -0.2, 0);
  ground.userData.lifehq = "floor";
  ground.castShadow = false;
  const left = box(WALL, height + 0.2, size + WALL, wall, -half - WALL / 2, -0.2, -WALL / 2);
  const back = box(size, height + 0.2, WALL, wall, 0, -0.2, -half - WALL / 2);
  const trim = mat(wall.color.clone().multiplyScalar(0.72));
  shell.add(ground, left, back);
  shell.add(box(0.04, 0.12, size, trim, -half + 0.02, 0, 0));
  shell.add(box(size, 0.12, 0.04, trim, 0, 0, -half + 0.02));
  return shell;
}

export interface RoundShell {
  radius: number;
  height: number;
  floor: MeshStandardMaterial;
  wall: MeshStandardMaterial;
  pattern?: "planks" | "tiles";
}

/** The back of a round wall starts here and runs half way round, behind the room. */
const ARC_START = Math.PI * 0.75;

/** A round floor with the back half of a round wall. */
export function roundShell({ radius, height, floor, wall, pattern = "tiles" }: RoundShell) {
  const shell = new Group();
  floor.map = floorTexture(pattern, radius * 2);
  const ground = new Mesh(new CylinderGeometry(radius, radius, 0.2, 48), floor);
  ground.position.y = -0.1;
  ground.receiveShadow = true;
  shell.add(ground, walkable(radius), halfWall(radius, height, wall));
  return shell;
}

/** The square the character can walk on inside a round room (the game's floor is a box). */
function walkable(radius: number) {
  const side = radius * 1.5;
  const area = box(side, 0.02, side, mat("#000000"), 0, -0.3, 0);
  area.visible = false;
  area.userData.lifehq = "floor";
  return area;
}

function halfWall(radius: number, height: number, wall: MeshStandardMaterial) {
  wall.side = DoubleSide;
  const outer = radius + WALL;
  const arc = [48, 1, true, ARC_START, Math.PI] as const;
  const g = new Group();
  const inside = new Mesh(new CylinderGeometry(radius, radius, height, ...arc), wall);
  const outside = new Mesh(new CylinderGeometry(outer, outer, height + 0.2, ...arc), wall);
  inside.position.y = height / 2;
  outside.position.y = height / 2 - 0.1;
  inside.receiveShadow = outside.receiveShadow = true;
  g.add(inside, outside);
  return g;
}

/** A place on a round wall: `deg` to the right of the middle of the back, `r` from the centre. */
export function onArc(deg: number, r: number, y?: number): Anchor {
  const a = (-135 - deg) * (Math.PI / 180);
  const x = Math.sin(a) * r;
  const z = Math.cos(a) * r;
  return { x, z, y, turn: Math.atan2(-x, -z) };
}

/** An island of ground around a room, a little below its floor, with earth showing at the rim. */
export function ground(radius: number, color: string, earth = "#9a7350", y = -0.14) {
  const top = mat(color, { roughness: 1 });
  const side = mat(earth, { roughness: 1 });
  const island = new Mesh(new CylinderGeometry(radius, radius * 0.86, 0.7, 48), [side, top, side]);
  island.position.y = y - 0.35;
  island.receiveShadow = true;
  return island;
}

/**
 * A point seen `right` and `up` of the room's middle on screen, `depth` metres
 * behind it, for far scenery that must not come in front of the room.
 */
export function behind(right: number, up: number, depth: number): Vector3 {
  const r = new Vector3(1, 0, -1).normalize().multiplyScalar(right);
  const u = new Vector3(-1, 2, -1).normalize().multiplyScalar(up);
  const d = new Vector3(1, 1, 1).normalize().multiplyScalar(-depth);
  return r.add(u).add(d);
}

/** A soft light under the ceiling that fills the room without hard shadows. */
export function ceilingLight(color: string, power: number, height: number) {
  const light = new PointLight(color, power, 9, 1.2);
  light.position.set(0.3, height, 0.3);
  return light;
}

const HALF = Math.PI / 2;

/** Slots of a square room `size` metres wide: sofa, shelf and music on the back wall, the rest on the left. */
export function squareAnchors(size: number): Record<SlotId, Anchor> {
  const w = -size / 2;
  return {
    window: { x: 0.5, y: 1.55, z: w, turn: 0 },
    sofa: { x: 0.5, z: w + 0.55, turn: 0 },
    shelf: { x: 2.05, z: w + 0.3, turn: 0 },
    music: { x: -1.05, z: w + 0.3, turn: 0 },
    lamp: { x: w + 0.4, z: w + 0.4, turn: Math.PI / 4 },
    desk: { x: w + 0.42, z: -0.95, turn: HALF },
    board: { x: w, y: 1.75, z: -0.95, turn: HALF },
    side: { x: w + 0.35, z: 0.25, turn: HALF },
    bed: { x: w + 1.02, z: 1.5, turn: HALF },
    plant: { x: 2.2, z: -1.3, turn: -0.4 },
    rug: { x: 0.7, z: 0.5, turn: 0 },
  };
}

/** Slots of a round room: everything stands along the back of the wall, facing the middle. */
export function roundAnchors(radius: number): Record<SlotId, Anchor> {
  return {
    window: onArc(0, radius - 0.02, 1.6),
    sofa: onArc(0, radius - 0.75),
    shelf: onArc(40, radius - 0.45),
    music: onArc(64, radius - 0.45),
    plant: onArc(84, radius - 0.5),
    desk: onArc(-43, radius - 0.55),
    board: onArc(-43, radius - 0.06, 1.8),
    lamp: onArc(-68, radius - 0.4),
    side: onArc(-86, radius - 0.45),
    bed: onArc(-112, radius - 1.25),
    rug: { x: 0.7, z: 0.7, turn: Math.PI / 4 },
  };
}
