import { ConeGeometry, Group, Mesh, MeshStandardMaterial, PointLight } from "three";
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

/** A cozy log shelter in the mountains, with a campfire in the middle. */
export function buildShelter(): BuiltRoom {
  const root = new Group();
  root.add(roomShell({ size: 8, height: 3, floor: mat("#6b4a32"), wall: mat("#8a5f3c") }));
  for (let y = 0.3; y < 3; y += 0.4) {
    root.add(
      box(0.05, 0.06, 8, mat("#6e4a2d"), -3.97, y, 0),
      box(8, 0.06, 0.05, mat("#6e4a2d"), 0, y, -3.97),
    );
  }
  root.add(leftWallWindow(8, -1.5, 1.1, 2.2, 1.3, mountainView()));

  const wood = mat("#5a3a22");
  const fire = new Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    fire.add(sphere(0.18, mat("#777777"), Math.cos(a) * 0.6, 0.1, Math.sin(a) * 0.6));
  }
  for (let i = 0; i < 3; i++) {
    const log = cylinder(0.07, 0.8, wood, 0, 0.05, 0);
    log.rotation.set(Math.PI / 2.3, (i / 3) * Math.PI, 0);
    fire.add(log);
  }
  const flame = new Mesh(new ConeGeometry(0.2, 0.5, 12), glow("#ff7a1a", 1.4));
  flame.position.y = 0.4;
  const flameLight = new PointLight("#ff9a3c", 14, 9, 1.4);
  flameLight.position.y = 0.9;
  flameLight.castShadow = true;
  fire.add(flame, flameLight);
  const campfire = item("solid", null, 0.6, 0.6, fire);
  const radio = item(
    "music",
    "Radio",
    0.6,
    -3.6,
    box(0.7, 0.45, 0.3, mat("#b5523b")),
    cylinder(0.12, 0.02, mat("#222"), -0.15, 0.2, 0.16),
  );
  radio.children[1].rotation.x = Math.PI / 2;

  const bench = item("seat", "Log bench", 2.4, 0.6, cylinder(0.25, 1.6, wood));
  bench.children[0].rotation.x = Math.PI / 2;
  bench.children[0].position.y = 0.25;
  const stump = item(
    "diary",
    "Journal stump",
    -1.5,
    2,
    cylinder(0.35, 0.5, wood),
    box(0.35, 0.05, 0.25, mat("#d8c8a8"), 0, 0.5, 0),
  );
  const shelf = item(
    "notes",
    "Book shelf",
    -3.7,
    1.5,
    box(0.4, 1.6, 1.2, wood),
    box(0.3, 0.35, 1, mat("#3d5a80"), 0.06, 0.2, 0),
    box(0.3, 0.35, 1, mat("#98c1d9"), 0.06, 0.75, 0),
  );
  const map = item(
    "tasks",
    "Trail map",
    -1.4,
    -3.93,
    box(1.3, 0.9, 0.03, canvasMaterial(trailMap()), 0, 1.3, 0),
  );
  const lantern = item(
    "calendar",
    "Lantern almanac",
    2.5,
    -3.6,
    box(0.5, 0.7, 0.4, wood),
    sphere(0.15, glow("#ffd27a", 2.5), 0, 0.9, 0),
  );
  const chest = item(
    "dashboard",
    "Supply chest",
    3,
    3,
    box(1, 0.6, 0.6, mat("#7a4e2d")),
    box(1.02, 0.08, 0.62, mat("#b08d57"), 0, 0.4, 0),
  );
  const axe = item("settings", "Tool rack", -3.9, -2.6, box(0.08, 1, 0.6, wood, 0, 0.9, 0));

  root.add(campfire, radio, bench, stump, shelf, map, lantern, chest, axe);
  root.add(pottedPlant(3.4, 3.4, 0.9, "#2e7d32"), petBed(-1.2, 2.6, "#b5523b"));
  root.add(light("#ffcf99", 2, -2, 2.6, -2, 8));

  return {
    root,
    update: (t) => {
      const flicker = 0.85 + Math.sin(t * 0.017) * 0.08 + Math.sin(t * 0.041) * 0.07;
      flameLight.intensity = 14 * flicker;
      flame.scale.set(flicker, 0.8 + flicker * 0.4, flicker);
    },
  };
}

function mountainView(): MeshStandardMaterial {
  return canvasMaterial(
    paint(256, 160, (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 160);
      sky.addColorStop(0, "#1b2a4a");
      sky.addColorStop(1, "#f4a261");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 256, 160);
      ctx.fillStyle = "#2b2d42";
      ctx.beginPath();
      ctx.moveTo(0, 160);
      ctx.lineTo(60, 70);
      ctx.lineTo(110, 120);
      ctx.lineTo(170, 40);
      ctx.lineTo(256, 130);
      ctx.lineTo(256, 160);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(170, 40);
      ctx.lineTo(155, 60);
      ctx.lineTo(185, 58);
      ctx.fill();
    }),
  );
}

function trailMap(): HTMLCanvasElement {
  return paint(200, 140, (ctx) => {
    ctx.fillStyle = "#e9dcc0";
    ctx.fillRect(0, 0, 200, 140);
    ctx.strokeStyle = "#b5523b";
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(15, 120);
    ctx.bezierCurveTo(60, 20, 120, 130, 185, 25);
    ctx.stroke();
  });
}
