import { ConeGeometry, DoubleSide, Group, Mesh } from "three";
import { cylinder, mat, sphere } from "../shapes";
import type { Theme } from "../types";
import { ceilingLight, roundAnchors, roundShell, WALL } from "./shell";

const RADIUS = 3;
const HEIGHT = 2.6;

/** The top room of a witch's tower, above the clouds. */
export const tower: Theme = {
  id: "tower",
  name: "Witch tower",
  description: "The top of a witch's tower, above the clouds.",
  accent: "#a77bff",
  light: "#e9dcff",
  backdrop: "linear-gradient(180deg, #2a1f4d, #6b4f9a 70%, #c58fb2)",
  anchors: roundAnchors(RADIUS),
  defaults: {
    bed: "double",
    sofa: "armchair",
    desk: "witch",
    window: "arched",
    board: "string",
    shelf: "potions",
    music: "wood",
    lamp: "candles",
    side: "stool",
    plant: "pumpkins",
    rug: "oval-blue",
  },
  async build() {
    const shell = roundShell({
      radius: RADIUS,
      height: HEIGHT,
      floor: mat("#8d7a9c"),
      wall: mat("#8b8598"),
    });
    shell.add(roof(), ceilingLight("#d9c2ff", 3, 2.4));
    const exterior = new Group();
    exterior.add(trunk(), clouds());
    return { shell, exterior };
  },
};

/** The back half of the pointed roof, so you look in under it. */
function roof() {
  const r = RADIUS + WALL + 0.2;
  const cone = new ConeGeometry(r, 3.6, 48, 1, true, Math.PI * 0.75, Math.PI);
  const tiles = mat("#5a3d8f", { side: DoubleSide });
  const mesh = new Mesh(cone, tiles);
  mesh.position.y = HEIGHT + 1.8;
  mesh.castShadow = false;
  const g = new Group();
  g.add(mesh, sphere(0.14, mat("#f2c14e"), 0, HEIGHT + 3.65, 0));
  return g;
}

/** The tower under the room, fading down into the clouds. */
function trunk() {
  const g = new Group();
  const stone = mat("#7d7889");
  g.add(cylinder(RADIUS + WALL + 0.12, 0.3, mat("#5d586b"), 0, -0.5, 0, 48));
  g.add(cylinder(RADIUS + WALL - 0.1, 7, stone, 0, -7.5, 0, 48));
  return g;
}

const CLOUDS: [number, number, number, number][] = [
  [4.6, -2.6, 1.5, 1.2],
  [-1.5, -3.4, 5.2, 1.4],
  [5.4, -3.8, -2.5, 1.6],
  [1.5, -4.4, 5.6, 1.1],
  [-5.6, -1.2, -1.5, 1.3],
  [-2, 0.6, -5.4, 1.5],
  [3.6, -5.2, 3.9, 1.8],
];

function clouds() {
  const g = new Group();
  const white = mat("#f6f1ff", { roughness: 1 });
  for (const [x, y, z, s] of CLOUDS) {
    for (const [dx, dy, r] of [
      [0, 0, 0.7],
      [0.75, -0.1, 0.5],
      [-0.75, -0.12, 0.48],
      [0.3, 0.3, 0.45],
    ]) {
      const puff = sphere(r * s, white, x + dx * s, y + dy * s, z - dx * s * 0.4);
      puff.castShadow = false;
      g.add(puff);
    }
  }
  return g;
}
