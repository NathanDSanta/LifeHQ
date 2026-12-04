import type { AvatarLook, BrowStyle, EyeStyle, MouthStyle } from "./look";

/**
 * The face is painted on a canvas and wrapped around the front of the head like
 * a decal; repainting it is how the character blinks and smiles. The canvas
 * covers ±1 radian around the front of the head: 256 px per radian, with the
 * centre of the canvas straight ahead.
 */
export type Expression = "normal" | "blink" | "happy" | "sleep" | "surprised";

export const FACE_SIZE = 512;
/** Half the angle the face canvas covers, in radians. */
export const FACE_SPAN = 1;
const C = FACE_SIZE / 2;
const EYE_Y = 266;
const BROW_Y = 214;
const MOUTH_Y = 400;
const INK = "#2a1a17";

type Ctx = CanvasRenderingContext2D;
type Side = -1 | 1;

export function drawFace(ctx: Ctx, look: AvatarLook, expression: Expression) {
  ctx.clearRect(0, 0, FACE_SIZE, FACE_SIZE);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  drawMarksUnder(ctx, look);
  drawFacialHair(ctx, look);
  drawNoseShade(ctx, look);
  for (const side of [-1, 1] as Side[]) {
    drawEye(ctx, look, expression, side);
    drawBrow(ctx, look, side, expression);
  }
  drawMouth(ctx, look, expression);
  drawMarksOver(ctx, look);
}

// Eyes ------------------------------------------------------------------------

interface EyeShape {
  w: number; // half-width
  up: number; // height of the upper lid curve
  down: number; // depth of the lower lid curve
  tilt: number; // outer corner lift in px
  hood: number; // how far the lid hangs over the eye, 0..1
  crease: boolean;
}

const SHAPES: Record<EyeStyle, Omit<EyeShape, "w">> = {
  round: { up: 22, down: 16, tilt: 0, hood: 0, crease: true },
  almond: { up: 18, down: 11, tilt: 4, hood: 0, crease: true },
  hooded: { up: 17, down: 11, tilt: 0, hood: 0.35, crease: false },
  upturned: { up: 17, down: 10, tilt: 10, hood: 0, crease: true },
  downturned: { up: 18, down: 12, tilt: -7, hood: 0.1, crease: true },
  monolid: { up: 12, down: 9, tilt: 4, hood: 0.2, crease: false },
};

function eyeCentre(look: AvatarLook, side: Side): [number, number] {
  return [C + side * (74 + look.eyeSpacing * 26), EYE_Y];
}

function eyeShape(look: AvatarLook): EyeShape {
  const k = 0.8 + look.eyeSize * 0.45;
  const s = SHAPES[look.eyes];
  return { ...s, w: 30 * k, up: s.up * k, down: s.down * k, tilt: s.tilt * k };
}

/** The almond outline of one eye. Outer corner is on the `side` side. */
function eyePath(ctx: Ctx, x: number, y: number, e: EyeShape, side: Side) {
  const inner: [number, number] = [x - side * e.w, y + 2];
  const outer: [number, number] = [x + side * e.w, y - e.tilt];
  ctx.beginPath();
  ctx.moveTo(...inner);
  ctx.bezierCurveTo(
    inner[0] + side * e.w * 0.4,
    y - e.up * 1.3,
    outer[0] - side * e.w * 0.5,
    y - e.up * 1.25,
    ...outer,
  );
  ctx.bezierCurveTo(
    outer[0] - side * e.w * 0.4,
    y + e.down * 1.2,
    inner[0] + side * e.w * 0.5,
    y + e.down * 1.3,
    ...inner,
  );
  ctx.closePath();
}

function drawEye(ctx: Ctx, look: AvatarLook, expression: Expression, side: Side) {
  const [x, y] = eyeCentre(look, side);
  const e = eyeShape(look);
  if (look.makeup === "shadow" || look.makeup === "both") eyeshadow(ctx, x, y, e, look.makeupColor);
  if (expression === "blink" || expression === "sleep") return closedEye(ctx, x, y, e, side, false);
  if (expression === "happy") return closedEye(ctx, x, y, e, side, true);
  const open = expression === "surprised" ? 1.25 : 1;
  const shape = { ...e, up: e.up * open, down: e.down * open };
  ctx.save();
  eyePath(ctx, x, y, shape, side);
  ctx.fillStyle = "#f7f3f0";
  ctx.fill();
  ctx.clip();
  iris(ctx, x, y - 1, e.w * 0.56, look.eyeColor);
  if (e.hood) lid(ctx, x, y, e, look.skin);
  ctx.restore();
  lashLine(ctx, x, y, shape, side, look.makeup === "eyeliner" || look.makeup === "both");
  if (e.crease) crease(ctx, x, y, e, side, look.skin);
}

function iris(ctx: Ctx, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
  g.addColorStop(0, shade(color, 0.25));
  g.addColorStop(0.75, color);
  g.addColorStop(1, shade(color, -0.45));
  disc(ctx, x, y, r, r, g);
  disc(ctx, x, y, r * 0.45, r * 0.45, "#120c0c");
  disc(ctx, x + r * 0.35, y - r * 0.4, r * 0.22, r * 0.2, "rgba(255,255,255,0.95)");
  disc(ctx, x - r * 0.3, y + r * 0.35, r * 0.1, r * 0.1, "rgba(255,255,255,0.6)");
}

function lid(ctx: Ctx, x: number, y: number, e: EyeShape, skin: string) {
  ctx.fillStyle = shade(skin, -0.06);
  ctx.fillRect(x - e.w - 4, y - e.up * 1.4, e.w * 2 + 8, e.up * 1.4 * e.hood + e.up * 0.35);
}

function lashLine(ctx: Ctx, x: number, y: number, e: EyeShape, side: Side, liner: boolean) {
  const inner: [number, number] = [x - side * e.w, y + 2];
  const outer: [number, number] = [x + side * e.w, y - e.tilt];
  ctx.strokeStyle = INK;
  ctx.lineWidth = liner ? 6 : 4;
  ctx.beginPath();
  ctx.moveTo(...inner);
  ctx.bezierCurveTo(
    inner[0] + side * e.w * 0.4,
    y - e.up * 1.3,
    outer[0] - side * e.w * 0.5,
    y - e.up * 1.25,
    ...outer,
  );
  if (liner) ctx.lineTo(outer[0] + side * 12, outer[1] - 9);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(42,26,23,0.45)";
  ctx.beginPath();
  ctx.moveTo(outer[0], outer[1]);
  ctx.bezierCurveTo(
    outer[0] - side * e.w * 0.4,
    y + e.down * 1.2,
    inner[0] + side * e.w * 0.5,
    y + e.down * 1.3,
    ...inner,
  );
  ctx.stroke();
}

function crease(ctx: Ctx, x: number, y: number, e: EyeShape, side: Side, skin: string) {
  ctx.strokeStyle = shade(skin, -0.28);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - side * e.w * 0.7, y - e.up * 1.1);
  ctx.quadraticCurveTo(x, y - e.up * 1.75, x + side * e.w * 0.95, y - e.up * 0.9 - e.tilt);
  ctx.stroke();
}

function eyeshadow(ctx: Ctx, x: number, y: number, e: EyeShape, color: string) {
  const g = ctx.createRadialGradient(x, y - e.up, 2, x, y - e.up, e.w * 1.3);
  g.addColorStop(0, hexAlpha(color, 0.55));
  g.addColorStop(1, hexAlpha(color, 0));
  disc(ctx, x, y - e.up * 0.8, e.w * 1.35, e.up * 1.6, g);
}

function closedEye(ctx: Ctx, x: number, y: number, e: EyeShape, side: Side, happy: boolean) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - side * e.w, y + 2);
  if (happy) ctx.quadraticCurveTo(x, y - e.up * 1.2, x + side * e.w, y - e.tilt);
  else ctx.quadraticCurveTo(x, y + e.down * 0.9, x + side * e.w, y - e.tilt * 0.5);
  ctx.stroke();
}

// Brows -----------------------------------------------------------------------

const BROWS: Record<Exclude<BrowStyle, "none">, { thick: number; arch: number; taper: number }> = {
  soft: { thick: 7, arch: 9, taper: 0.5 },
  straight: { thick: 7, arch: 2, taper: 0.6 },
  arched: { thick: 6, arch: 16, taper: 0.35 },
  thick: { thick: 12, arch: 7, taper: 0.7 },
  thin: { thick: 3.5, arch: 10, taper: 0.5 },
};

function drawBrow(ctx: Ctx, look: AvatarLook, side: Side, expression: Expression) {
  if (look.brows === "none") return;
  const b = BROWS[look.brows];
  const [x] = eyeCentre(look, side);
  const y = BROW_Y + (expression === "surprised" ? -10 : 0);
  const w = 36 + look.eyeSize * 6;
  const inner = x - side * w * 0.85;
  const outer = x + side * w;
  ctx.fillStyle = shade(look.hairColor, -0.15);
  ctx.beginPath();
  ctx.moveTo(inner, y + 4);
  ctx.quadraticCurveTo(x, y - b.arch - b.thick, outer, y + 2 - b.arch * 0.2);
  ctx.quadraticCurveTo(x, y - b.arch + b.thick * (1 - b.taper), inner, y + 4 + b.thick);
  ctx.closePath();
  ctx.fill();
}

// Nose and mouth --------------------------------------------------------------

function drawNoseShade(ctx: Ctx, look: AvatarLook) {
  const y = 340 + look.noseSize * 6;
  disc(ctx, C, y + 10, 18, 5, "rgba(80,40,30,0.08)");
  for (const s of [-1, 1]) disc(ctx, C + s * 10, y + 2, 3.5, 2, "rgba(70,30,25,0.22)");
}

function drawMouth(ctx: Ctx, look: AvatarLook, expression: Expression) {
  const w = 30 + look.mouthWidth * 18;
  const full = 0.7 + look.lips * 0.7;
  const lip = look.lipColor;
  if (expression === "sleep") return void disc(ctx, C, MOUTH_Y, 7, 5, shade(lip, -0.35));
  const style: MouthStyle =
    expression === "surprised" ? "open" : expression === "happy" ? "grin" : look.mouth;
  const draw: Record<MouthStyle, () => void> = {
    smile: () => lips(ctx, w, full, lip, 7, 7),
    neutral: () => lips(ctx, w, full, lip, 0, 0),
    smirk: () => lips(ctx, w, full, lip, 9, -1),
    pout: () => lips(ctx, w * 0.8, full * 1.3, lip, -1, -1),
    grin: () => openMouth(ctx, w, full, lip, true),
    open: () => openMouth(ctx, w * 0.55, full, lip, false),
  };
  draw[style]();
}

/** Closed lips with a cupid's bow. `left`/`right` lift each corner. */
function lips(ctx: Ctx, w: number, full: number, color: string, right: number, left: number) {
  const y = MOUTH_Y;
  const L: [number, number] = [C - w, y - left];
  const R: [number, number] = [C + w, y - right];
  ctx.fillStyle = shade(color, -0.08);
  ctx.beginPath();
  ctx.moveTo(...L);
  ctx.quadraticCurveTo(C - w * 0.5, y - 10 * full, C - 5, y - 8 * full);
  ctx.lineTo(C, y - 5 * full);
  ctx.lineTo(C + 5, y - 8 * full);
  ctx.quadraticCurveTo(C + w * 0.5, y - 10 * full, ...R);
  ctx.quadraticCurveTo(C, y + 2, ...L);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...L);
  ctx.quadraticCurveTo(C, y + 2, ...R);
  ctx.quadraticCurveTo(C, y + 16 * full, ...L);
  ctx.fill();
  disc(ctx, C - 4, y + 6 * full, w * 0.25, 2.5 * full, "rgba(255,255,255,0.25)");
  ctx.strokeStyle = shade(color, -0.45);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(...L);
  ctx.quadraticCurveTo(C, y + 2, ...R);
  ctx.stroke();
}

function openMouth(ctx: Ctx, w: number, full: number, color: string, teeth: boolean) {
  const y = MOUTH_Y;
  ctx.beginPath();
  ctx.moveTo(C - w, y - 4);
  ctx.quadraticCurveTo(C, y - 9 * full, C + w, y - 4);
  ctx.quadraticCurveTo(C, y + (teeth ? 26 : 30) * full, C - w, y - 4);
  ctx.closePath();
  ctx.fillStyle = "#5a1f24";
  ctx.fill();
  if (teeth) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#fbf7f2";
    ctx.fillRect(C - w, y - 10, w * 2, 12);
    ctx.restore();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 6 * full;
  ctx.stroke();
}

// Marks, make-up and facial hair ------------------------------------------------

function drawMarksUnder(ctx: Ctx, look: AvatarLook) {
  if (look.marks === "blush")
    for (const s of [-1, 1]) disc(ctx, C + s * 110, 330, 34, 20, "rgba(235,110,120,0.28)");
  if (look.marks === "freckles") {
    const random = seeded(7);
    for (let i = 0; i < 45; i++) {
      // Scattered over the nose and cheeks, thicker in the middle.
      const x = C + (random() - 0.5) * 240 * (0.4 + random() * 0.6);
      const y = 318 + (random() - 0.5) * 50 + Math.abs(x - C) * 0.12;
      const size = 1 + random() * 1.4;
      disc(ctx, x, y, size, size, `rgba(130,80,55,${0.18 + random() * 0.25})`);
    }
  }
}

function drawMarksOver(ctx: Ctx, look: AvatarLook) {
  if (look.marks === "mole") disc(ctx, C + 58, MOUTH_Y - 18, 3.5, 3.5, "#4a2a20");
  if (look.marks === "scar") {
    ctx.strokeStyle = "rgba(255,235,225,0.75)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(C + 70, BROW_Y - 20);
    ctx.lineTo(C + 100, EYE_Y + 40);
    ctx.stroke();
  }
  if (look.marks === "cyber") cyberLines(ctx);
}

function cyberLines(ctx: Ctx) {
  ctx.strokeStyle = "#5ee7ff";
  ctx.lineWidth = 2.5;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(C + s * 60, EYE_Y + 32);
    ctx.lineTo(C + s * 110, EYE_Y + 32);
    ctx.lineTo(C + s * 130, EYE_Y + 60);
    ctx.lineTo(C + s * 130, 380);
    ctx.stroke();
    disc(ctx, C + s * 130, 380, 4, 4, "#5ee7ff");
  }
}

function drawFacialHair(ctx: Ctx, look: AvatarLook) {
  const hair = look.hairColor;
  const f = look.facialHair;
  if (f === "stubble" || f === "beard" || f === "full")
    jawShadow(ctx, hexAlpha(hair, f === "stubble" ? 0.28 : 0.85));
  if (f === "mustache" || f === "full" || f === "goatee") mustache(ctx, hair);
  if (f === "goatee") disc(ctx, C, MOUTH_Y + 38, 26, 22, hair);
}

/** Stubble or a beard base: a soft-edged shape along the jaw. */
function jawShadow(ctx: Ctx, color: string) {
  // Drawn far off the canvas; only its blurred shadow lands on the face, which gives soft edges.
  const away = FACE_SIZE * 2;
  ctx.save();
  ctx.translate(away, 0);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = -away;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.moveTo(C - 170, 300);
  ctx.quadraticCurveTo(C - 150, 470, C, 500);
  ctx.quadraticCurveTo(C + 150, 470, C + 170, 300);
  ctx.lineTo(C + 140, 300);
  ctx.quadraticCurveTo(C + 110, MOUTH_Y + 10, C, MOUTH_Y - 28);
  ctx.quadraticCurveTo(C - 110, MOUTH_Y + 10, C - 140, 300);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function mustache(ctx: Ctx, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(C, MOUTH_Y - 26);
  ctx.quadraticCurveTo(C - 40, MOUTH_Y - 30, C - 50, MOUTH_Y - 2);
  ctx.quadraticCurveTo(C - 25, MOUTH_Y - 14, C, MOUTH_Y - 12);
  ctx.quadraticCurveTo(C + 25, MOUTH_Y - 14, C + 50, MOUTH_Y - 2);
  ctx.quadraticCurveTo(C + 40, MOUTH_Y - 30, C, MOUTH_Y - 26);
  ctx.fill();
}

// Helpers -----------------------------------------------------------------------

function disc(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Repeatable random numbers, so freckles stay put between blinks. */
function seeded(seed: number) {
  let n = seed;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}

function hexAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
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
