import { Group } from "three";
import { box, cylinder, glow, mat } from "./shapes";
import type { Made } from "./types";

export type BoardKind = "cork" | "white" | "string" | "screen";

/**
 * A picture board on a wall, facing +z with its middle at the origin. Its
 * `board` size tells where your pictures get pinned.
 */
export function makeBoard(kind: BoardKind): Made {
  const group = new Group();
  const [w, h] = kind === "string" ? [1.7, 0.75] : [1.5, 0.95];
  if (kind === "cork") group.add(panel(w, h, "#b5793f", "#d9a66b"));
  if (kind === "white") group.add(panel(w, h, "#cfd5dd", "#f7f8fa"));
  if (kind === "screen") group.add(panel(w, h, "#2a3140", "#101622"), edge(w, h));
  if (kind === "string") group.add(line(w, h));
  group.userData.board = { w: w - 0.15, h: h - 0.15 };
  return { object: group };
}

function panel(w: number, h: number, frame: string, face: string) {
  const g = new Group();
  g.add(box(w + 0.1, h + 0.1, 0.04, mat(frame), 0, -h / 2 - 0.05, 0.02));
  g.add(box(w, h, 0.02, mat(face), 0, -h / 2, 0.045));
  return g;
}

/** A glowing strip under a screen. */
function edge(w: number, h: number) {
  return box(w, 0.03, 0.03, glow("#59e0ff", 1.6), 0, -h / 2 - 0.04, 0.05);
}

/** A string between two pegs; the pictures hang under it. */
function line(w: number, h: number) {
  const g = new Group();
  const rope = cylinder(0.008, w, mat("#8a6a4a"), 0, 0, 0.03, 6);
  rope.rotation.z = Math.PI / 2;
  rope.position.set(0, h / 2, 0.03);
  const peg = mat("#6b4a32");
  g.add(rope, box(0.05, 0.05, 0.06, peg, -w / 2, h / 2 - 0.025, 0.03));
  g.add(box(0.05, 0.05, 0.06, peg, w / 2, h / 2 - 0.025, 0.03));
  return g;
}
