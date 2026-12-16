import { BufferGeometry, Float32BufferAttribute, Group, Points, PointsMaterial } from "three";
import { scatter } from "../models";
import { cylinder, mat } from "../shapes";
import type { Theme } from "../types";
import { ceilingLight, ground, squareAnchors, squareShell, WALL } from "./shell";

const SIZE = 5.2;
const HEIGHT = 2.4;
const FLAKES = 260;

/** A log cabin in the snow. */
export const cabin: Theme = {
  id: "cabin",
  name: "Cabin",
  description: "A warm log cabin in a snowy forest.",
  accent: "#e39a5b",
  light: "#ffe2bf",
  backdrop: "linear-gradient(180deg, #5b6f96, #c9d6e8)",
  anchors: squareAnchors(SIZE),
  defaults: {
    bed: "frame",
    sofa: "bench",
    desk: "workbench",
    window: "wide",
    board: "string",
    shelf: "crates",
    music: "wood",
    lamp: "barrel",
    side: "crate",
    plant: "xmas",
    rug: "stripes",
  },
  async build() {
    const wood = mat("#9a6a44");
    const shell = squareShell({ size: SIZE, height: HEIGHT, floor: mat("#b98558"), wall: wood });
    shell.add(logs(), ceilingLight("#ffcf9a", 3.2, 2.2));
    const exterior = new Group();
    const snow = snowfall();
    exterior.add(ground(6.6, "#f3f7fb", "#b9c4d4"), await forest(), snow);
    return { shell, exterior, update: (time) => fall(snow, time) };
  },
};

/** Round logs along the inside of both walls, so they look stacked. */
function logs() {
  const g = new Group();
  const bark = mat("#8a5c3a");
  const half = SIZE / 2;
  for (let y = 0.3; y < HEIGHT; y += 0.34) {
    const back = cylinder(0.17, SIZE, bark, 0, 0, 0, 10);
    back.rotation.z = Math.PI / 2;
    back.position.set(0, y, -half - WALL / 2 + 0.08);
    const left = cylinder(0.17, SIZE, bark, 0, 0, 0, 10);
    left.rotation.x = Math.PI / 2;
    left.position.set(-half - WALL / 2 + 0.08, y, 0);
    back.castShadow = left.castShadow = false;
    g.add(back, left);
  }
  return g;
}

function forest() {
  return scatter(
    [
      ["kh-tree-snow-a", -4.3, -1.6, 0, 1.5],
      ["kh-tree-snow-b", -1.6, -4.4, 1, 1.6],
      ["kh-tree-snow-a", 1.9, -4.3, 2, 1.4],
      ["kh-tree-snow-b", -4.5, 2.2, 0.5, 1.3],
      ["kh-tree-snow-a", 4.6, -3.2, 0.5, 1.1],
      ["kh-snowman-hat", 3.9, 1.2, -0.9, 0.8],
      ["kh-sled", 1.4, 3.9, 0.6, 1],
      ["kn-log_stack", 3.6, -1.6, 0.2, 1.3],
      ["kh-snow-pile", 3.4, 3.4, 0, 1.1],
      ["kh-snow-pile", -2.6, 3.7, 1, 1],
      ["kh-rocks-medium", -4.6, 4.2, 0, 0.6],
      ["kh-present-a-rectangle", 3.3, 0, 0.3, 0.5],
      ["kh-lantern", 3.2, 3.0, 0, 0.75],
    ],
    -0.14,
  );
}

/** Snowflakes over the forest; they fall and start again at the top. */
function snowfall() {
  const spots: number[] = [];
  for (let i = 0; i < FLAKES; i++) {
    const a = i * 2.399;
    const r = 3.2 + ((i * 53) % 40) / 10;
    spots.push(Math.cos(a) * r, (i * 37) % 6, Math.sin(a) * r);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(spots, 3));
  const flakes = new Points(geometry, new PointsMaterial({ color: "#ffffff", size: 0.07 }));
  flakes.userData.start = spots.filter((_, i) => i % 3 === 1);
  return flakes;
}

function fall(flakes: Points, time: number) {
  const position = flakes.geometry.attributes.position;
  const start = flakes.userData.start as number[];
  for (let i = 0; i < position.count; i++) {
    position.setY(i, 6 - ((start[i] + time * 0.0006) % 6));
  }
  position.needsUpdate = true;
}
