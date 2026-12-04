import { CanvasTexture, type Texture } from "three";
import type { Fur, Tone } from "./look";

/** Repaints the fur pixels of a picture (RGBA bytes) in a coat's tone, in place. */
export function recolour(data: Uint8ClampedArray, width: number, fur: Fur, tone: Tone) {
  const height = data.length / 4 / width;
  for (let i = 0; i < data.length; i += 4) {
    const [h, s, v] = toHsv(data[i], data[i + 1], data[i + 2]);
    if (s < 0.3 || h < fur.hue[0] || h > fur.hue[1]) continue;
    const px = i / 4;
    if (kept(fur, (px % width) / width, Math.floor(px / width) / height)) continue;
    const rgb = toRgb(tone.hue, Math.min(1, s * tone.rich), Math.min(1, v * tone.light));
    data.set(rgb, i);
  }
}

function kept(fur: Fur, u: number, v: number): boolean {
  return (fur.keep ?? []).some(([x, y, r]) => Math.hypot(u - x, v - y) < r);
}

/** A copy of a model's picture with its fur in a coat's tone. */
export function coatTexture(source: Texture, fur: Fur, tone: Tone): Texture {
  const image = source.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const g = canvas.getContext("2d");
  if (!g) return source;
  g.drawImage(image, 0, 0);
  const pixels = g.getImageData(0, 0, canvas.width, canvas.height);
  recolour(pixels.data, canvas.width, fur, tone);
  g.putImageData(pixels, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.flipY = source.flipY;
  texture.colorSpace = source.colorSpace;
  texture.wrapS = source.wrapS;
  texture.wrapT = source.wrapT;
  return texture;
}

/** Hue in degrees, saturation and value 0..1, from 0..255 colour bytes. */
export function toHsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return [0, 0, max / 255];
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return [h, d / max, max / 255];
}

export function toRgb(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [f(5), f(3), f(1)];
}
