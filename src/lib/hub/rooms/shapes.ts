import {
  BoxGeometry,
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  CylinderGeometry,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  SphereGeometry,
  type ColorRepresentation,
} from "three";

/** Small helpers for building room walls, floors and decorations out of simple shapes, in metres. */

export function mat(color: ColorRepresentation, extra: Partial<MeshStandardMaterial> = {}) {
  return new MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...extra });
}

export function glow(color: ColorRepresentation, intensity = 2) {
  return mat(color, { emissive: color as never, emissiveIntensity: intensity });
}

/** A box whose bottom sits at y. */
export function box(
  w: number,
  h: number,
  d: number,
  material: MeshStandardMaterial,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new Mesh(new BoxGeometry(w, h, d), material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function cylinder(
  r: number,
  h: number,
  material: MeshStandardMaterial,
  x = 0,
  y = 0,
  z = 0,
  sides = 24,
) {
  const mesh = new Mesh(new CylinderGeometry(r, r, h, sides), material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function sphere(r: number, material: MeshStandardMaterial, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(new SphereGeometry(r, 24, 16), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

export function light(
  color: ColorRepresentation,
  intensity: number,
  x: number,
  y: number,
  z: number,
  range = 6,
) {
  const l = new PointLight(color, intensity, range, 1.4);
  l.position.set(x, y, z);
  return l;
}

/** Light-and-dark lines painted in grey, so the floor's own colour still shows through. */
export function floorTexture(pattern: "planks" | "tiles", size: number) {
  const canvas = paint(512, 512, (ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 512, 512);
    if (pattern === "tiles") return drawTiles(ctx);
    drawPlanks(ctx);
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(size / 4, size / 4);
  return texture;
}

function drawPlanks(ctx: CanvasRenderingContext2D) {
  const row = 512 / 8;
  for (let r = 0; r < 8; r++) {
    const shift = (r * 197) % 512;
    for (let x = -512; x < 512; x += 256) {
      const tone = 225 + ((r * 7 + x / 32) % 4) * 8;
      ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
      ctx.fillRect(x + shift, r * row, 254, row - 3);
    }
  }
}

function drawTiles(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#c8c8c8";
  for (let i = 0; i <= 512; i += 128) {
    ctx.fillRect(i - 2, 0, 4, 512);
    ctx.fillRect(0, i - 2, 512, 4);
  }
}

/** A glowing material painted with a 2D canvas, used for windows, posters and screens. */
export function canvasMaterial(canvas: HTMLCanvasElement): MeshStandardMaterial {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({
    map: texture,
    emissive: "#ffffff",
    emissiveMap: texture,
    emissiveIntensity: 0.9,
  });
}

/** Paints a canvas with a callback, for canvasMaterial. */
export function paint(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  return canvas;
}
