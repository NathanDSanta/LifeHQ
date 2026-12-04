import {
  BoxGeometry,
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  SphereGeometry,
  type ColorRepresentation,
  type Object3D,
} from "three";

/** Small helpers for building rooms out of simple shapes, in metres. */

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
  const l = new PointLight(color, intensity, range, 1.6);
  l.position.set(x, y, z);
  return l;
}

/** Groups parts into one piece of furniture with a LifeHQ action, like an Empty in Blender. */
export function item(
  action: string,
  label: string | null,
  x: number,
  z: number,
  ...parts: Object3D[]
) {
  const group = new Group();
  group.add(...parts);
  group.position.set(x, 0, z);
  group.userData = label ? { lifehq: action, lifehq_label: label } : { lifehq: action };
  return group;
}

export interface Shell {
  size: number;
  height: number;
  floor: MeshStandardMaterial;
  wall: MeshStandardMaterial;
  /** Wooden planks (default), square tiles, or a plain floor. */
  pattern?: "planks" | "tiles" | "plain";
}

/** Floor plus the two back walls (on -x and -z), the only ones the isometric camera sees. */
export function roomShell({ size, height, floor, wall, pattern = "planks" }: Shell): Group {
  const half = size / 2;
  const t = 0.2;
  const shell = new Group();
  if (pattern !== "plain") floor.map = floorTexture(pattern, size);
  const floorMesh = box(size, t, size, floor, 0, -t, 0);
  floorMesh.userData.lifehq = "floor";
  const left = box(t, height, size + t, wall, -half - t / 2, -t, -t / 2);
  const right = box(size, height, t, wall, 0, -t, -half - t / 2);
  left.castShadow = right.castShadow = false;
  shell.add(floorMesh, left, right, baseboards(size, wall));
  return shell;
}

/** A skirting board along the bottom of both walls, a shade darker than the wall. */
function baseboards(size: number, wall: MeshStandardMaterial) {
  const half = size / 2;
  const trim = mat(wall.color.clone().multiplyScalar(0.7));
  const g = new Group();
  g.add(
    box(0.04, 0.12, size, trim, -half + 0.02, 0, 0),
    box(size, 0.12, 0.04, trim, 0, 0, -half + 0.02),
  );
  return g;
}

/** Light-and-dark lines painted in grey, so the floor's own colour still shows through. */
function floorTexture(pattern: "planks" | "tiles", size: number) {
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

/** A framed window on the left wall (x = -size/2), showing a picture behind it. */
export function leftWallWindow(
  size: number,
  z: number,
  y: number,
  w: number,
  h: number,
  view: MeshStandardMaterial,
) {
  const half = size / 2;
  const frame = mat("#2b2b36");
  const g = new Group();
  g.add(box(0.06, h + 0.16, w + 0.16, frame, -half + 0.03, y - 0.08, z));
  g.add(box(0.08, h, w, view, -half + 0.06, y, z));
  return g;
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
