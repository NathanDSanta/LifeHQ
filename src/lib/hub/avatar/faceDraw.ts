/**
 * Draws the face pictures for expressions. The kit's face pictures are 256 px
 * squares with the left eye, brow and mouth half on the left side and the
 * right ones on the right; these helpers redraw them closed, smiling, raised...
 */

export type EyeShape = "open" | "wide" | "closed" | "happy" | "wink";
export type MouthShape = "own" | "smile" | "grin" | "o" | "frown" | "cat" | "flat";

const SIZE = 256;
const INK = "#1b1414";
const MOUTH = { x: 128, y: 57 };

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const g = c.getContext("2d")!;
  g.lineCap = g.lineJoin = "round";
  return [c, g];
}

/** Where each half of a picture has paint: [left, right]. */
export function halves(img: CanvasImageSource): [Box, Box] {
  const [, g] = canvas();
  g.drawImage(img, 0, 0, SIZE, SIZE);
  const data = g.getImageData(0, 0, SIZE, SIZE).data;
  return [paintBox(data, 0, SIZE / 2), paintBox(data, SIZE / 2, SIZE)];
}

function paintBox(data: Uint8ClampedArray, from: number, to: number): Box {
  let [x0, y0, x1, y1] = [to, SIZE, from, 0];
  for (let y = 0; y < SIZE; y++) {
    for (let x = from; x < to; x++) {
      if (data[(y * SIZE + x) * 4 + 3] < 40) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  if (x1 < x0) return { x: (from + to) / 2 - 20, y: 50, w: 40, h: 26 };
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** The eyes picture drawn with a shape: closed and happy are hand-drawn arcs. */
export function drawEyes(img: CanvasImageSource, eyes: [Box, Box], shape: EyeShape) {
  const [c, g] = canvas();
  eyes.forEach((box, side) => {
    const own = shape === "open" || (shape === "wink" && side === 1);
    if (own) copyHalf(g, img, side, 1);
    else if (shape === "wide") copyHalf(g, img, side, 1.15, box);
    else arc(g, box, shape === "closed" ? 1 : -1);
  });
  return c;
}

/** Copies one half of a picture, optionally scaled about the paint in it. */
function copyHalf(
  g: CanvasRenderingContext2D,
  img: CanvasImageSource,
  side: number,
  scale: number,
  box?: Box,
) {
  g.save();
  g.beginPath();
  g.rect(side * 128, 0, 128, SIZE);
  g.clip();
  if (box) {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    g.translate(cx, cy);
    g.scale(scale, scale);
    g.translate(-cx, -cy);
  }
  g.drawImage(img, 0, 0, SIZE, SIZE);
  g.restore();
}

/** A closed eye: a curve bowing down (bend 1, asleep) or up (bend -1, smiling ^). */
function arc(g: CanvasRenderingContext2D, box: Box, bend: number) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h * (bend > 0 ? 0.55 : 0.6);
  const half = Math.max(12, box.w * 0.42);
  g.strokeStyle = INK;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - half, cy);
  g.quadraticCurveTo(cx, cy + bend * half * 0.9, cx + half, cy);
  g.stroke();
}

/** The brows picture, raised by `lift` px and tilted (positive: inner ends up, worried). */
export function drawBrows(img: CanvasImageSource, brows: [Box, Box], lift: number, tilt: number) {
  const [c, g] = canvas();
  brows.forEach((box, side) => {
    g.save();
    g.beginPath();
    g.rect(side * 128, 0, 128, SIZE);
    g.clip();
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    g.translate(cx, cy - lift);
    g.rotate(side === 0 ? -tilt : tilt);
    g.translate(-cx, -cy);
    g.drawImage(img, 0, 0, SIZE, SIZE);
    g.restore();
  });
  return c;
}

/** A hand-drawn mouth in the kit's simple line style, or the chosen picture for "own". */
export function drawMouth(img: CanvasImageSource, shape: MouthShape) {
  const [c, g] = canvas();
  if (shape === "own") {
    g.drawImage(img, 0, 0, SIZE, SIZE);
    return c;
  }
  const { x, y } = MOUTH;
  g.strokeStyle = g.fillStyle = INK;
  g.lineWidth = 4;
  g.beginPath();
  if (shape === "smile") curve(g, x - 18, y - 4, x, y + 12, x + 18, y - 4);
  if (shape === "frown") curve(g, x - 14, y + 5, x, y - 7, x + 14, y + 5);
  if (shape === "flat") curve(g, x - 11, y, x, y + 1, x + 11, y);
  if (shape === "cat") {
    curve(g, x - 14, y - 3, x - 7, y + 9, x, y - 1);
    g.quadraticCurveTo(x + 7, y + 9, x + 14, y - 3);
  }
  g.stroke();
  if (shape === "o") ellipse(g, x, y + 1, 6, 8);
  if (shape === "grin") grin(g, x, y);
  return c;
}

function curve(
  g: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  bx: number,
  by: number,
) {
  g.moveTo(ax, ay);
  g.quadraticCurveTo(cx, cy, bx, by);
}

function ellipse(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

/** An open laughing mouth: a dark D shape with a little tongue. */
function grin(g: CanvasRenderingContext2D, x: number, y: number) {
  g.beginPath();
  g.moveTo(x - 17, y - 6);
  g.lineTo(x + 17, y - 6);
  g.quadraticCurveTo(x + 15, y + 16, x, y + 16);
  g.quadraticCurveTo(x - 15, y + 16, x - 17, y - 6);
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = "#e07a7a";
  ellipse(g, x, y + 15, 10, 7);
  g.restore();
}
