import { Group } from "three";
import {
  bookStack,
  clockOnLeftWall,
  cushion,
  frameOnBackWall,
  mug,
  petBed,
  pottedPlant,
} from "./decor";
import type { MeshStandardMaterial } from "three";
import { skyWindow } from "../sky/skyView";
import { box, cylinder, glow, item, light, mat, roomShell, sphere } from "./kit";
import type { BuiltRoom } from "./types";

/** The default room: a plain square room with one piece of furniture per feature. */
export function buildSimpleRoom(): BuiltRoom {
  const root = new Group();
  root.add(roomShell({ size: 8, height: 3, floor: mat("#c9a27a"), wall: mat("#e7e2f3") }));
  root.add(box(3.2, 0.02, 2.4, mat("#7b6fd6"), 1.2, 0, 1.2)); // rug

  const wood = mat("#8a5a3b");
  const dark = mat("#2b2d42");

  const desk = item(
    "diary",
    "Desk",
    -3,
    -2.2,
    box(1.6, 0.08, 0.8, wood, 0, 0.72, 0),
    box(0.08, 0.72, 0.7, wood, -0.74, 0, 0),
    box(0.08, 0.72, 0.7, wood, 0.74, 0, 0),
    ...computer(dark),
    ...papers(),
  );
  desk.rotation.y = Math.PI / 2;

  const shelf = item("notes", "Bookshelf", -3.75, 1.2, box(0.45, 2, 1.4, wood));
  const colors = ["#e76f51", "#2a9d8f", "#e9c46a", "#8ab4f8", "#f4a261"];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 5; i++) {
      shelf.add(
        box(0.3, 0.42, 0.16, mat(colors[(i + row) % 5]), 0.1, 0.15 + row * 0.62, -0.5 + i * 0.25),
      );
    }
  }

  const board = item(
    "board",
    "Picture board",
    0.6,
    -3.92,
    box(1.8, 1.1, 0.05, mat("#c69c6d"), 0, 1.15, 0),
    box(0.25, 0.25, 0.02, mat("#ffd166"), 0.72, 1.95, 0.04),
  );

  const speaker = item(
    "music",
    "Speaker",
    2.6,
    -3.5,
    box(0.5, 1.1, 0.45, dark),
    cylinder(0.16, 0.02, glow("#8b7bff", 1.5), 0, 0.75, 0.23),
    cylinder(0.1, 0.02, glow("#4fd1c5", 1.5), 0, 0.35, 0.23),
  );
  speaker.children.slice(1).forEach((c) => (c.rotation.x = Math.PI / 2));

  const sofaMat = mat("#5b6cc9");
  const sofa = item(
    "seat",
    "Sofa",
    2.2,
    1.6,
    box(2, 0.45, 0.9, sofaMat),
    box(2, 0.6, 0.25, sofaMat, 0, 0.45, -0.33),
    box(0.25, 0.3, 0.9, sofaMat, -0.9, 0.45, 0),
    box(0.25, 0.3, 0.9, sofaMat, 0.9, 0.45, 0),
  );
  sofa.rotation.y = Math.PI / 2;

  const screen = item(
    "dashboard",
    "Dashboard screen",
    -3.92,
    -0.4,
    box(0.05, 0.9, 1.5, dark, 0, 1.3, 0),
    box(0.02, 0.8, 1.4, glow("#4fd1c5", 0.8), 0.03, 1.35, 0),
  );

  const calendar = item(
    "calendar",
    "Wall calendar",
    -1.6,
    -3.92,
    box(0.7, 0.8, 0.03, mat("#fdfdfd"), 0, 1.5, 0),
    box(0.7, 0.18, 0.04, mat("#ef476f"), 0, 2.12, 0),
  );

  const settings = item(
    "settings",
    "Control panel",
    3.6,
    -3.92,
    box(0.5, 0.7, 0.06, mat("#3d405b"), 0, 1.1, 0),
    sphere(0.05, glow("#06d6a0", 2), 0, 1.6, 0.05),
  );

  root.add(desk, shelf, board, speaker, sofa, screen, calendar, settings);
  root.add(...decorations());
  root.add(light("#ffd9a0", 6, 0, 2.6, 0, 9));
  const outside = skyWindow(8, 2.75, 1.1, 1.1, 1.2);
  root.add(outside.group);
  return { root, skies: [outside.view] };
}

/** A monitor, keyboard and mouse; the screen glows. */
function computer(dark: MeshStandardMaterial) {
  const screen = box(0.56, 0.34, 0.025, glow("#9fd8ff", 1.2), 0, 0.92, -0.2);
  screen.rotation.x = -0.08;
  return [
    box(0.62, 0.4, 0.04, dark, 0, 0.89, -0.23),
    screen,
    box(0.06, 0.12, 0.06, dark, 0, 0.78, -0.24),
    box(0.22, 0.015, 0.16, dark, 0, 0.78, -0.24),
    box(0.46, 0.02, 0.15, mat("#3d405b"), 0, 0.8, 0.08),
    box(0.06, 0.02, 0.09, mat("#3d405b"), 0.36, 0.8, 0.1),
  ];
}

/** A few loose sheets of paper and a pencil. */
function papers() {
  const paper = mat("#fbf8ee");
  const sheets = [
    box(0.21, 0.004, 0.29, paper, -0.5, 0.8, 0.05),
    box(0.21, 0.004, 0.29, paper, -0.46, 0.805, 0.08),
    box(0.21, 0.004, 0.29, mat("#fff3b0"), 0.5, 0.8, -0.05),
  ];
  sheets[1].rotation.y = 0.25;
  sheets[2].rotation.y = -0.15;
  const pencil = box(0.012, 0.012, 0.17, mat("#f2b632"), -0.36, 0.81, 0.12);
  pencil.rotation.y = 0.6;
  return [...sheets, pencil];
}

function decorations() {
  const cushions = [cushion(1.95, 0.62, 1.0, "#ffd166"), cushion(1.95, 0.62, 2.2, "#ef476f")];
  for (const c of cushions) c.scale.set(0.4, 0.6, 1);
  return [
    pottedPlant(-3.3, 3.3, 1.2),
    pottedPlant(3.5, -2.6, 0.8, "#81c784"),
    mug(-2.85, 0.8, -1.65),
    bookStack(-3.05, 0.8, -2.75),
    frameOnBackWall(2.3, 1.75, 0.7, 0.5, "#8ab4f8"),
    clockOnLeftWall(-2.2, 2.1),
    petBed(-1.8, 2.9),
    ...cushions,
  ];
}
