import { Color, Group, MeshStandardMaterial } from "three";
import { cushion, frameOnBackWall, mug, petBed, pottedPlant } from "./decor";
import { box, canvasMaterial, cylinder, glow, item, light, mat, paint, roomShell } from "./kit";
import type { BuiltRoom } from "./types";
import { skyWindow } from "../sky/skyView";

/** A cozy gamer bedroom with RGB lights that cycle colours. */
export function buildBedroom(): BuiltRoom {
  const root = new Group();
  root.add(roomShell({ size: 8, height: 3, floor: mat("#3b3550"), wall: mat("#2e2a45") }));
  root.add(box(3, 0.02, 2.2, mat("#5e548e"), 0.8, 0, 0.8)); // rug

  const rgb = glow("#ff4fd8", 1.2);
  root.add(box(0.04, 0.05, 8, rgb, -3.97, 2.8, 0), box(8, 0.05, 0.04, rgb, 0, 2.8, -3.97));

  const black = mat("#17171f");
  const deskTop = box(2.2, 0.06, 0.8, black, 0, 0.74, 0);
  const desk = item(
    "dashboard",
    "Battle station",
    -1.2,
    -3.45,
    deskTop,
    box(0.06, 0.74, 0.7, black, -1.05, 0, 0),
    box(0.06, 0.74, 0.7, black, 1.05, 0, 0),
    box(0.9, 0.5, 0.04, black, -0.48, 0.95, -0.15),
    box(0.84, 0.44, 0.02, canvasMaterial(screen("#4fd1c5")), -0.48, 0.98, -0.12),
    box(0.9, 0.5, 0.04, black, 0.48, 0.95, -0.15),
    box(0.84, 0.44, 0.02, canvasMaterial(screen("#8b7bff")), 0.48, 0.98, -0.12),
  );
  const pc = item(
    "music",
    "RGB tower",
    0.4,
    -3.5,
    box(0.35, 0.8, 0.7, black),
    box(0.02, 0.7, 0.6, rgb, 0.18, 0.05, 0),
  );
  const chair = item(
    "seat",
    "Gaming chair",
    -1.2,
    -2.4,
    cylinder(0.3, 0.06, black, 0, 0.05, 0),
    box(0.6, 0.12, 0.6, mat("#e63946"), 0, 0.5, 0),
    box(0.6, 0.9, 0.12, mat("#e63946"), 0, 0.62, 0.28),
  );
  const bed = item(
    "seat",
    "Bed",
    2.6,
    -2.2,
    box(1.6, 0.4, 2.4, mat("#6c5b7b")),
    box(1.6, 0.15, 2.4, mat("#f1e3f3"), 0, 0.4, 0),
    box(1.3, 0.15, 0.45, mat("#ffffff"), 0, 0.55, -0.9),
    box(1.6, 0.8, 0.1, mat("#4a3f5c"), 0, 0, -1.2),
  );
  const nightstand = item(
    "diary",
    "Diary on the nightstand",
    3.6,
    -0.5,
    box(0.5, 0.5, 0.5, mat("#8d6e63")),
    box(0.3, 0.04, 0.22, mat("#e9c46a"), 0, 0.5, 0),
  );
  const shelf = item("notes", "Manga shelf", -3.75, 0.2, box(0.4, 1.8, 1.4, mat("#4e4466")));
  ["#ef476f", "#ffd166", "#06d6a0", "#118ab2"].forEach((c, row) =>
    shelf.add(box(0.3, 0.3, 1.2, mat(c), 0.05, 0.15 + row * 0.42, 0)),
  );
  const whiteboard = item(
    "tasks",
    "Quest board",
    -3.93,
    2.4,
    box(0.04, 0.9, 1.4, mat("#f8f9fa"), 0, 1.3, 0),
  );
  const poster = item(
    "calendar",
    "Calendar poster",
    1.8,
    -3.94,
    box(0.8, 1.1, 0.02, canvasMaterial(screen("#ff7eb6")), 0, 1.4, 0),
  );
  const lamp = item(
    "settings",
    "Smart lamp",
    3.5,
    3.3,
    cylinder(0.05, 1.4, black),
    cylinder(0.25, 0.3, glow("#ffd27a", 1.5), 0, 1.4, 0),
  );

  root.add(desk, pc, chair, bed, nightstand, shelf, whiteboard, poster, lamp);
  root.add(
    pottedPlant(-3.4, 3.4, 0.9),
    mug(-0.35, 0.8, -3.3, "#ff4fd8"),
    frameOnBackWall(-3.1, 1.6, 0.6, 0.45, "#5e548e"),
    cushion(2.15, 0.7, -3.05, "#ff9ec7"),
    cushion(3.0, 0.7, -3.05, "#9fb4ff"),
    petBed(1.0, 3.0, "#8b7bff"),
  );
  const rgbLight = light("#ff4fd8", 4, -2, 2.4, -2, 8);
  root.add(rgbLight, light("#9fb4ff", 3, 2, 2.6, 2, 9));

  const outside = skyWindow(8, -1.6, 1.2, 1.2, 1.1);
  root.add(outside.group);

  const hue = new Color();
  return {
    root,
    skies: [outside.view],
    update: (t) => {
      hue.setHSL((((t * 0.00005) % 1) + 1) % 1, 0.9, 0.6);
      (rgb as MeshStandardMaterial).emissive.copy(hue);
      rgbLight.color.copy(hue);
    },
  };
}

function screen(color: string): HTMLCanvasElement {
  return paint(128, 72, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 128, 72);
    g.addColorStop(0, "#0b0f1f");
    g.addColorStop(1, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 72);
    ctx.fillStyle = "#ffffffaa";
    for (let i = 0; i < 5; i++) ctx.fillRect(10, 10 + i * 11, 40 + ((i * 37) % 60), 4);
  });
}
