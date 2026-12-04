import type { AvatarLook, BrowStyle, EyeStyle, MouthStyle } from "./look";

/**
 * The face is painted on a 2D canvas and wrapped around the front of the head,
 * like a decal. Redrawing it is cheap, which is how the character blinks and
 * smiles. Coordinates are on a 256 × 256 canvas; the eyes sit near the middle.
 */
export type Expression = "normal" | "blink" | "happy" | "sleep" | "surprised";

export const FACE_SIZE = 256;
const EYE_X = 46;
const EYE_Y = 132;
const INK = "#2a1d1a";

type Ctx = CanvasRenderingContext2D;
type Side = -1 | 1;

export function drawFace(ctx: Ctx, look: AvatarLook, expression: Expression) {
  ctx.clearRect(0, 0, FACE_SIZE, FACE_SIZE);
  drawExtra(ctx, look);
  for (const side of [-1, 1] as Side[]) {
    drawEye(ctx, look, expression, side);
    drawBrow(ctx, look.brows, look.hairColor, side, expression);
  }
  drawMouth(ctx, expression === "surprised" ? "open" : look.mouth, expression);
}

function eyeCentre(side: Side): [number, number] {
  return [128 + side * EYE_X, EYE_Y];
}

function drawEye(ctx: Ctx, look: AvatarLook, expression: Expression, side: Side) {
  const [x, y] = eyeCentre(side);
  if (expression === "blink" || expression === "sleep") return closedEye(ctx, x, y, false);
  if (expression === "happy") return closedEye(ctx, x, y, true);
  const draw: Record<EyeStyle, () => void> = {
    round: () => roundEye(ctx, x, y, look.eyeColor, 15, 1),
    sparkle: () => roundEye(ctx, x, y, look.eyeColor, 17, 2),
    lashes: () => (roundEye(ctx, x, y, look.eyeColor, 15, 1), lashes(ctx, x, y, side)),
    almond: () => almondEye(ctx, x, y, look.eyeColor),
    sleepy: () => sleepyEye(ctx, x, y, look.eyeColor),
    dot: () => dotEye(ctx, x, y),
  };
  draw[look.eyes]();
}

function roundEye(ctx: Ctx, x: number, y: number, color: string, r: number, shines: number) {
  ellipse(ctx, x, y, r * 0.85, r, "#ffffff");
  ellipse(ctx, x, y + 2, r * 0.68, r * 0.82, color);
  ellipse(ctx, x, y + 3, r * 0.36, r * 0.44, INK);
  ellipse(ctx, x + r * 0.3, y - r * 0.35, r * 0.22, r * 0.22, "#ffffff");
  if (shines > 1) ellipse(ctx, x - r * 0.3, y + r * 0.4, r * 0.12, r * 0.12, "#ffffff");
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.85, r, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
}

function almondEye(ctx: Ctx, x: number, y: number, color: string) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 17, y);
  ctx.quadraticCurveTo(x, y - 16, x + 17, y);
  ctx.quadraticCurveTo(x, y + 12, x - 17, y);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.clip();
  ellipse(ctx, x, y, 9, 10, color);
  ellipse(ctx, x, y, 4.5, 5, INK);
  ellipse(ctx, x + 3, y - 4, 2.5, 2.5, "#ffffff");
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 1);
  ctx.quadraticCurveTo(x, y - 17, x + 18, y + 1);
  ctx.stroke();
}

function sleepyEye(ctx: Ctx, x: number, y: number, color: string) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 20, y - 2, 40, 22);
  ctx.clip();
  roundEye(ctx, x, y, color, 14, 1);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(x - 13, y - 1);
  ctx.lineTo(x + 13, y - 1);
  ctx.stroke();
}

function dotEye(ctx: Ctx, x: number, y: number) {
  ellipse(ctx, x, y, 6, 8, INK);
  ellipse(ctx, x + 2, y - 3, 2, 2, "#ffffff");
}

function lashes(ctx: Ctx, x: number, y: number, side: Side) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  for (const k of [0, 1]) {
    const lx = x + side * (10 + k * 4);
    ctx.beginPath();
    ctx.moveTo(lx, y - 10 + k * 4);
    ctx.lineTo(lx + side * 7, y - 16 + k * 4);
    ctx.stroke();
  }
}

function closedEye(ctx: Ctx, x: number, y: number, happy: boolean) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (happy) ctx.arc(x, y + 6, 11, Math.PI * 1.15, Math.PI * 1.85);
  else ctx.arc(x, y - 4, 12, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
}

function drawBrow(ctx: Ctx, style: BrowStyle, color: string, side: Side, expression: Expression) {
  if (style === "none") return;
  const [x, y] = eyeCentre(side);
  const lift = expression === "surprised" ? -6 : 0;
  const width = { soft: 4, thick: 7, thin: 2.5, angry: 5 }[style];
  const tilt = style === "angry" ? 5 : -1; // angry brows drop towards the nose
  ctx.strokeStyle = shade(color, -0.25);
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - side * 12, y - 26 + lift + tilt);
  ctx.quadraticCurveTo(x, y - 32 + lift, x + side * 14, y - 27 + lift - tilt);
  ctx.stroke();
}

function drawMouth(ctx: Ctx, style: MouthStyle, expression: Expression) {
  const x = 128;
  const y = expression === "sleep" ? 196 : 192;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  if (expression === "sleep") return void ellipse(ctx, x, y, 5, 4, "#7a2f35");
  const draw: Record<MouthStyle, () => void> = {
    smile: () => arc(ctx, x, y - 10, 14, 0.2, 0.8),
    grin: () => grin(ctx, x, y),
    neutral: () => line(ctx, x - 10, y, x + 10, y),
    smirk: () => {
      ctx.beginPath();
      ctx.moveTo(x - 10, y + 1);
      ctx.quadraticCurveTo(x + 4, y + 4, x + 13, y - 5);
      ctx.stroke();
    },
    open: () => ellipse(ctx, x, y, 8, 10, "#7a2f35"),
    cat: () => {
      arc(ctx, x - 7, y - 3, 7, 0.05, 0.95);
      arc(ctx, x + 7, y - 3, 7, 0.05, 0.95);
    },
    tongue: () => {
      arc(ctx, x, y - 10, 14, 0.2, 0.8);
      ellipse(ctx, x + 4, y + 6, 6, 6, "#ff7a8a");
    },
  };
  draw[style]();
}

function grin(ctx: Ctx, x: number, y: number) {
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 4);
  ctx.quadraticCurveTo(x, y + 20, x + 16, y - 4);
  ctx.closePath();
  ctx.fillStyle = "#7a2f35";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x - 11, y - 3, 22, 5);
}

function drawExtra(ctx: Ctx, look: AvatarLook) {
  const hair = shade(look.hairColor, -0.1);
  switch (look.extra) {
    case "blush":
      for (const s of [-1, 1]) ellipse(ctx, 128 + s * 62, 168, 15, 8, "rgba(255,105,120,0.35)");
      break;
    case "freckles":
      for (const s of [-1, 1])
        for (let i = 0; i < 5; i++)
          ellipse(
            ctx,
            128 + s * (50 + (i % 3) * 9),
            160 + (i % 2) * 7,
            2,
            2,
            "rgba(140,80,50,0.6)",
          );
      break;
    case "stubble":
      stubble(ctx, "rgba(60,40,30,0.18)");
      break;
    case "beard":
      beard(ctx, hair);
      break;
    case "mustache":
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.ellipse(118, 180, 13, 6, 0.2, 0, Math.PI * 2);
      ctx.ellipse(138, 180, 13, 6, -0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
  }
}

function stubble(ctx: Ctx, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(60, 160);
  ctx.quadraticCurveTo(128, 280, 196, 160);
  ctx.quadraticCurveTo(128, 205, 60, 160);
  ctx.fill();
}

function beard(ctx: Ctx, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(56, 150);
  ctx.quadraticCurveTo(128, 300, 200, 150);
  ctx.lineTo(186, 150);
  ctx.quadraticCurveTo(170, 178, 146, 182);
  ctx.quadraticCurveTo(128, 172, 110, 182);
  ctx.quadraticCurveTo(86, 178, 70, 150);
  ctx.closePath();
  ctx.fill();
  ellipse(ctx, 128, 194, 9, 5, "#7a2f35");
}

// Small drawing helpers -------------------------------------------------------

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function arc(ctx: Ctx, x: number, y: number, r: number, from: number, to: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * from, Math.PI * to);
  ctx.stroke();
}

function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** Lightens (amount > 0) or darkens (amount < 0) a #rrggbb colour. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const c = (n >> shift) & 255;
    const v = amount < 0 ? c * (1 + amount) : c + (255 - c) * amount;
    return Math.round(Math.min(255, Math.max(0, v)));
  };
  const out = (channel(16) << 16) | (channel(8) << 8) | channel(0);
  return `#${out.toString(16).padStart(6, "0")}`;
}
