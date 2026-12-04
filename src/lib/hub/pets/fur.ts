import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from "three";
import type { PetStyle } from "./look";

/**
 * Coat materials. The pattern is painted on a small canvas that wraps around a
 * sphere: x runs around the body, y from back (top) to belly (bottom).
 */
const W = 128;
const H = 64;

export function furMat(style: PetStyle, withBelly = true): MeshStandardMaterial {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return plainMat(style.base);
  ctx.fillStyle = style.base;
  ctx.fillRect(0, 0, W, H);
  PAINTERS[style.pattern](ctx, style.accent);
  if (withBelly && style.belly !== style.base) belly(ctx, style.belly);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({ map, roughness: 0.85 });
}

export function plainMat(color: string, roughness = 0.8) {
  return new MeshStandardMaterial({ color, roughness });
}

type Painter = (ctx: CanvasRenderingContext2D, color: string) => void;

const PAINTERS: Record<PetStyle["pattern"], Painter> = {
  solid: () => {},
  stripes: (ctx, color) => {
    ctx.fillStyle = color;
    for (let x = 4; x < W; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + 5, H * 0.3, x + 1, H * 0.6);
      ctx.lineTo(x + 5, H * 0.6);
      ctx.quadraticCurveTo(x + 10, H * 0.3, x + 6, 0);
      ctx.fill();
    }
  },
  bands: (ctx, color) => {
    ctx.fillStyle = color;
    for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 7, H);
  },
  spots: (ctx, color) => blobs(ctx, color, 22, 2, 4),
  patches: (ctx, color) => blobs(ctx, color, 5, 9, 16),
};

/** Deterministic "random" spots, so a pet looks the same every time. */
function blobs(
  ctx: CanvasRenderingContext2D,
  color: string,
  count: number,
  min: number,
  max: number,
) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = (i * 53 + 17) % W;
    const y = (i * 29 + 7) % (H * 0.75);
    const r = min + ((i * 7) % (max - min + 1));
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.3, r, (i % 3) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function belly(ctx: CanvasRenderingContext2D, color: string) {
  const g = ctx.createLinearGradient(0, H * 0.55, 0, H * 0.75);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, H * 0.55, W, H * 0.45);
}
