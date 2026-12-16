import {
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  Points,
  PointsMaterial,
} from "three";
import { scatter } from "../models";
import { cylinder, glow, mat, sphere } from "../shapes";
import type { Theme } from "../types";
import { behind, ceilingLight, roundAnchors, roundShell, WALL } from "./shell";

const RADIUS = 3;
const HEIGHT = 2.4;

/** A small space pod drifting among the stars. */
export const pod: Theme = {
  id: "pod",
  name: "Space pod",
  description: "A cozy pod drifting among the stars.",
  accent: "#59d7f0",
  light: "#e4f4ff",
  backdrop: "radial-gradient(circle at 30% 20%, #23305e, #070a18 70%)",
  space: true,
  anchors: roundAnchors(RADIUS),
  defaults: {
    bed: "bunk",
    sofa: "pod",
    desk: "console",
    window: "round",
    board: "screen",
    shelf: "lockers",
    music: "console",
    lamp: "tube",
    side: "planet",
    plant: "crystals",
    rug: "stripes-blue",
  },
  async build() {
    const shell = roundShell({
      radius: RADIUS,
      height: HEIGHT,
      floor: mat("#aab6c8", { metalness: 0.2 }),
      wall: mat("#dfe6ef", { metalness: 0.15 }),
    });
    shell.add(strip(0.5), strip(HEIGHT - 0.25), ceilingLight("#cfeaff", 3, 2.2));
    const exterior = new Group();
    exterior.add(hull(), stars(), planet(), await rocks());
    return { shell, exterior };
  },
};

/** A glowing band round the inside of the wall. */
function strip(y: number) {
  const r = RADIUS - 0.01;
  const geometry = new CylinderGeometry(r, r, 0.06, 48, 1, true, Math.PI * 0.75, Math.PI);
  const band = new Mesh(geometry, glow("#59d7f0", 1.4));
  band.material.side = DoubleSide;
  band.position.y = y;
  return band;
}

/** The pod's body under the floor, with three engines. */
function hull() {
  const g = new Group();
  const metal = mat("#8c97ab", { metalness: 0.3 });
  g.add(cylinder(RADIUS + WALL + 0.25, 0.35, metal, 0, -0.55, 0, 48));
  g.add(cylinder(RADIUS - 0.4, 0.5, mat("#6d778c", { metalness: 0.3 }), 0, -1.05, 0, 48));
  for (const a of [0.4, 2.5, 4.6]) {
    const x = Math.cos(a) * 1.4;
    const z = Math.sin(a) * 1.4;
    g.add(
      cylinder(0.45, 0.5, metal, x, -1.5, z, 20),
      cylinder(0.32, 0.12, glow("#59d7f0", 2), x, -1.6, z, 20),
    );
  }
  return g;
}

/** Stars on a far sheet behind the pod. */
function stars() {
  const spots: number[] = [];
  for (let i = 0; i < 420; i++) {
    const right = ((i * 7919) % 3400) / 100 - 17;
    const up = ((i * 104729) % 2200) / 100 - 11;
    spots.push(...behind(right, up, 16 + (i % 5)).toArray());
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(spots, 3));
  const dots = new PointsMaterial({ color: "#ffffff", size: 2.2, sizeAttenuation: false });
  return new Points(geometry, dots);
}

/** A ringed planet far behind the pod. */
function planet() {
  const g = new Group();
  const ball = sphere(1.25, mat("#f0a35e", { roughness: 1 }), 0, 0, 0);
  const ring = cylinder(2.1, 0.04, mat("#f7d9a8", { roughness: 1 }), 0, 0, 0, 48);
  ring.rotation.z = 0.35;
  ball.castShadow = ring.castShadow = false;
  g.add(ball, ring);
  g.position.copy(behind(-6.6, 3.2, 12));
  return g;
}

function rocks() {
  return scatter(
    [
      ["kp-meteor_detailed", 5.2, 2.4, 0.4, 0.8],
      ["kp-meteor", 2.6, 5.4, 1.4, 0.5],
      ["kp-rock_largeA", 5.6, -2.2, 2, 0.6],
      ["kp-satelliteDish", 4.4, 4.2, -2.2, 0.9],
    ],
    -1.1,
  );
}
