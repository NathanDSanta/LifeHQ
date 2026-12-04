import { Group, MeshStandardMaterial } from "three";
import {
  box,
  canvasMaterial,
  cylinder,
  glow,
  item,
  leftWallWindow,
  light,
  mat,
  paint,
  roomShell,
  sphere,
} from "./kit";
import { petBed, pottedPlant } from "./decor";
import type { BuiltRoom } from "./types";

/** A spaceship bridge: metal floor, glowing strips and a window full of stars. */
export function buildSpaceship(): BuiltRoom {
  const root = new Group();
  root.add(
    roomShell({
      size: 8,
      height: 3.2,
      floor: mat("#3a3f55", { metalness: 0.6, roughness: 0.4 }),
      wall: mat("#565c78", { metalness: 0.5 }),
      pattern: "tiles",
    }),
  );

  const strip = glow("#5ee7ff", 2.5);
  root.add(box(0.04, 0.06, 8, strip, -3.98, 2.6, 0), box(8, 0.06, 0.04, strip, 0, 2.6, -3.98));
  for (let i = -3; i <= 3; i += 2) root.add(box(7.6, 0.01, 0.03, glow("#2c3b6b", 1), 0, 0, i));
  root.add(leftWallWindow(8, -0.5, 1.1, 3.2, 1.4, starfield()));

  const metal = mat("#7d86a8", { metalness: 0.7, roughness: 0.35 });
  const dark = mat("#1d2033", { metalness: 0.5 });

  const helm = item(
    "diary",
    "Captain's log",
    -2.6,
    -3,
    box(1.8, 0.9, 0.7, metal),
    box(1.6, 0.04, 0.5, glow("#8b7bff", 1.4), 0, 0.92, 0.02),
  );
  const chair = item(
    "seat",
    "Pilot seat",
    -2.6,
    -1.7,
    cylinder(0.12, 0.45, dark),
    box(0.7, 0.12, 0.7, mat("#c0392b"), 0, 0.45, 0),
    box(0.7, 0.8, 0.12, mat("#c0392b"), 0, 0.57, -0.3),
  );
  chair.rotation.y = Math.PI;
  const holo = item(
    "dashboard",
    "Holo table",
    1,
    0.5,
    cylinder(0.7, 0.8, metal),
    cylinder(0.6, 0.02, glow("#4fd1c5", 2), 0, 0.81, 0),
  );
  const hologram = sphere(
    0.35,
    new MeshStandardMaterial({
      color: "#4fd1c5",
      emissive: "#4fd1c5",
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.45,
      wireframe: true,
    }),
    0,
    1.4,
    0,
  );
  holo.add(hologram);
  const crates = item(
    "notes",
    "Archive crates",
    -3.2,
    2.6,
    box(1, 0.8, 1, mat("#c8a24a")),
    box(0.8, 0.6, 0.8, mat("#b08a3a"), 0.05, 0.8, 0.05),
  );
  const terminal = item(
    "tasks",
    "Mission terminal",
    1.6,
    -3.7,
    box(1.2, 1.4, 0.4, dark),
    box(1, 0.6, 0.02, glow("#ffb347", 1.2), 0, 0.7, 0.21),
  );
  const jukebox = item(
    "music",
    "Space jukebox",
    3.3,
    -3.4,
    box(0.9, 1.6, 0.6, mat("#8b2fc9", { metalness: 0.4 })),
    cylinder(0.3, 0.05, glow("#ff7eb6", 2), 0, 1.1, 0.3),
  );
  jukebox.children[1].rotation.x = Math.PI / 2;
  const calendar = item(
    "calendar",
    "Star chart",
    -0.5,
    -3.92,
    box(1.2, 0.8, 0.04, glow("#1b3b6f", 0.8), 0, 1.4, 0),
  );
  const engineering = item(
    "settings",
    "Engineering panel",
    -3.9,
    1,
    box(0.1, 1.2, 0.8, dark, 0, 0.8, 0),
    sphere(0.06, glow("#06d6a0", 3), 0.06, 1.5, 0),
  );

  root.add(helm, chair, holo, crates, terminal, jukebox, calendar, engineering);
  root.add(pottedPlant(3.4, 3.4, 0.9, "#5ee7ff"), petBed(-2.4, 2.8, "#5ee7ff"));
  root.add(light("#9fb4ff", 5, 0, 2.8, 0, 10), light("#4fd1c5", 3, 1, 1.6, 0.5, 4));

  return {
    root,
    update: (t) => {
      hologram.rotation.y = t * 0.0008;
      hologram.position.y = 1.4 + Math.sin(t * 0.002) * 0.05;
    },
  };
}

function starfield(): MeshStandardMaterial {
  const canvas = paint(256, 256, (ctx) => {
    ctx.fillStyle = "#05061a";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random()})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
    }
    ctx.fillStyle = "#7b5cff66";
    ctx.beginPath();
    ctx.arc(190, 80, 40, 0, Math.PI * 2);
    ctx.fill();
  });
  return canvasMaterial(canvas);
}
