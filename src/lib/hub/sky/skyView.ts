import { CanvasTexture, Group, PointLight, type MeshStandardMaterial } from "three";
import { box, canvasMaterial, leftWallWindow, mat, paint } from "../maps/kit";
import { daylight, type Daylight } from "./daylight";

const W = 256;
const H = 192;
/** Rain and snow move, so the window repaints a few times a second. */
const FRAME_MS = 70;

/**
 * What you see through a window: the sky for the time of day, the sun or the
 * moon and stars, clouds, and falling rain or snow. A soft light comes in
 * through the glass in the same colour.
 */
export class SkyView {
  readonly material: MeshStandardMaterial;
  readonly glow = new PointLight("#ffffff", 0, 4, 1.8);
  private canvas = paint(W, H, () => {});
  private light: Daylight = daylight(0.6);
  private last = 0;

  constructor() {
    this.material = canvasMaterial(this.canvas);
    this.draw(0);
  }

  setDaylight(light: Daylight) {
    this.light = light;
    this.glow.color.set(light.sun);
    this.glow.intensity = 0.4 + light.day * 2.2;
    this.draw(performance.now());
  }

  update(now: number) {
    const moving = ["rain", "snow", "storm"].includes(this.light.sky);
    if (!moving || now - this.last < FRAME_MS) return;
    this.draw(now);
  }

  private draw(now: number) {
    this.last = now;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    drawSky(ctx, this.light, now / 1000);
    (this.material.map as CanvasTexture).needsUpdate = true;
    this.material.emissiveIntensity = 0.35 + this.light.day * 0.75;
  }
}

/** A framed window on the left wall with a live sky behind it. */
export function skyWindow(size: number, z: number, y: number, w: number, h: number) {
  const view = new SkyView();
  const group = new Group();
  group.add(leftWallWindow(size, z, y, w, h, view.material));
  view.glow.position.set(-size / 2 + 0.6, y + h / 2, z);
  group.add(view.glow, sill(size, z, y, w, h));
  return { group, view };
}

/** Window bars in a cross, so it reads as a window and not a poster. */
function sill(size: number, z: number, y: number, w: number, h: number) {
  const frame = mat("#2b2b36");
  const x = -size / 2 + 0.11;
  const g = new Group();
  g.add(box(0.03, h, 0.04, frame, x, y, z), box(0.03, 0.04, w, frame, x, y + h / 2 - 0.02, z));
  g.add(box(0.22, 0.04, w + 0.2, frame, -size / 2 + 0.11, y - 0.06, z));
  return g;
}

// Painting ---------------------------------------------------------------------

function drawSky(ctx: CanvasRenderingContext2D, d: Daylight, t: number) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, d.skyTop);
  g.addColorStop(1, d.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (d.day < 0.4) stars(ctx, 1 - d.day / 0.4, d.sky);
  sunOrMoon(ctx, d);
  clouds(ctx, d, t);
  hills(ctx, d);
  if (d.sky === "rain" || d.sky === "storm") rain(ctx, t, d.sky === "storm");
  if (d.sky === "snow") snow(ctx, t);
  if (d.sky === "storm" && Math.sin(t * 1.7) > 0.995) flash(ctx);
}

function stars(ctx: CanvasRenderingContext2D, strength: number, sky: Daylight["sky"]) {
  if (sky !== "clear" && sky !== "partly") return;
  ctx.fillStyle = `rgba(255,255,255,${0.8 * strength})`;
  for (let i = 0; i < 40; i++) ctx.fillRect((i * 97) % W, (i * 53) % (H * 0.6), 1.5, 1.5);
}

function sunOrMoon(ctx: CanvasRenderingContext2D, d: Daylight) {
  if (d.sky === "cloudy" || d.sky === "fog" || d.sky === "rain" || d.sky === "storm") return;
  const day = d.elevation > -0.05;
  const height = Math.max(0, Math.min(1, Math.abs(Math.sin(d.elevation)) * 1.6));
  const y = H * 0.75 - height * H * 0.55;
  const x = W * 0.68;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, day ? 40 : 26);
  glow.addColorStop(0, day ? "rgba(255,244,210,0.95)" : "rgba(235,240,255,0.9)");
  glow.addColorStop(0.35, day ? "rgba(255,220,150,0.5)" : "rgba(200,210,255,0.25)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = day ? "#fff6dc" : "#eef1ff";
  ctx.beginPath();
  ctx.arc(x, y, day ? 11 : 8, 0, Math.PI * 2);
  ctx.fill();
}

const CLOUDS: Partial<Record<Daylight["sky"], number>> = {
  partly: 3,
  cloudy: 7,
  fog: 9,
  rain: 8,
  snow: 7,
  storm: 9,
};

function clouds(ctx: CanvasRenderingContext2D, d: Daylight, t: number) {
  const count = CLOUDS[d.sky] ?? 1;
  const dark = d.sky === "storm" || d.sky === "rain" ? 0.45 : 0.85;
  const tone = Math.round(255 * dark * (0.35 + d.day * 0.65));
  ctx.fillStyle = `rgba(${tone},${tone},${Math.min(255, tone + 12)},0.85)`;
  for (let i = 0; i < count; i++) {
    const x = ((i * 71 + t * 4) % (W + 80)) - 40;
    const y = 20 + ((i * 29) % 70);
    puff(ctx, x, y, 18 + (i % 3) * 6);
  }
  if (d.sky === "fog") {
    ctx.fillStyle = `rgba(${tone},${tone},${tone},0.55)`;
    ctx.fillRect(0, 0, W, H);
  }
}

function puff(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.arc(x + r * 0.9, y + 3, r * 0.75, 0, Math.PI * 2);
  ctx.arc(x - r * 0.9, y + 4, r * 0.7, 0, Math.PI * 2);
  ctx.fill();
}

function hills(ctx: CanvasRenderingContext2D, d: Daylight) {
  const tone = Math.round(40 + d.day * 60);
  ctx.fillStyle = `rgb(${tone * 0.6},${tone},${tone * 0.7})`;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 16)
    ctx.lineTo(x, H * 0.8 - Math.sin(x * 0.03) * 10 - (x % 48) * 0.1);
  ctx.lineTo(W, H);
  ctx.fill();
}

function rain(ctx: CanvasRenderingContext2D, t: number, heavy: boolean) {
  ctx.strokeStyle = "rgba(200,215,255,0.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < (heavy ? 90 : 55); i++) {
    const x = (i * 37 + t * 40) % W;
    const y = (i * 53 + t * 420) % H;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 10);
  }
  ctx.stroke();
}

function snow(ctx: CanvasRenderingContext2D, t: number) {
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < 70; i++) {
    const x = (i * 37 + Math.sin(t + i) * 8 + W) % W;
    const y = (i * 53 + t * 30) % H;
    ctx.fillRect(x, y, 2, 2);
  }
}

function flash(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillRect(0, 0, W, H);
}
