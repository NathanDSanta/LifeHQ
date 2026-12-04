import {
  CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  Vector3,
  type Material,
} from "three";
import { cone, ellipsoid, joint, limb } from "../shapes";
import { shade } from "./face";
import { shapeScale, type HeadShape } from "./headShape";
import type { AvatarLook, HairStyle } from "./look";

/**
 * Hair is one sculpted surface around the skull, like hair in a game: it hugs
 * the head, stops at a hairline around the face, and can hang down as a
 * curtain for longer styles. Some styles add pieces (a ponytail, spikes...).
 * Pieces in `swing` sway as the character moves.
 */
export interface Hair {
  group: Group;
  swing: Group[];
  /** True when the hair hides the ears. */
  coversEars: boolean;
}

/** How one layer of hair sits on the head. Angles are radians on the face (down is +). */
interface Layer {
  /** Height of the hairline at the middle of the forehead; above -0.2 reads as bangs. */
  fringe: number;
  /** Moves the hairline down on one side, for a side part. */
  sweep?: number;
  /** Where short hair ends above the ears, and at the nape. */
  sides?: number;
  nape?: number;
  /** Thickness, in head radii. */
  volume: number;
  /** Extra height on the crown. */
  top?: number;
  /** Hanging length below the middle of the head, in head radii (0: none). */
  length?: number;
  wave?: number;
  curl?: number;
}

interface Style {
  layers: Layer[];
  extras?: (r: number, m: Material, h: Hair) => void;
}

const SHORT: Layer = { fringe: -0.4, sides: 0.02, nape: 0.42, volume: 0.1, top: 0.1 };
const TIED: Layer = { fringe: -0.42, sides: 0.05, nape: 0.38, volume: 0.07 };

const STYLES: Record<HairStyle, Style> = {
  short: { layers: [SHORT] },
  buzz: { layers: [{ fringe: -0.48, sides: 0.06, nape: 0.35, volume: 0.035 }] },
  sidepart: { layers: [{ ...SHORT, fringe: -0.36, sweep: 0.12, top: 0.16 }] },
  undercut: {
    layers: [
      { fringe: -0.5, sides: 0.06, nape: 0.35, volume: 0.03 },
      { fringe: -0.42, sides: -0.45, nape: -0.2, volume: 0.16, top: 0.25 },
    ],
  },
  messy: { layers: [{ ...SHORT, fringe: -0.3, volume: 0.13 }], extras: tufts },
  spiky: { layers: [{ ...SHORT, volume: 0.08 }], extras: spikes },
  curly: { layers: [{ fringe: -0.3, sides: 0.15, nape: 0.5, volume: 0.24, curl: 0.06 }] },
  afro: { layers: [{ fringe: -0.4, sides: 0.25, nape: 0.4, volume: 0.6, curl: 0.05, top: 0.1 }] },
  mohawk: { layers: [{ fringe: -0.5, sides: 0.06, nape: 0.35, volume: 0.02 }], extras: fins },
  bob: { layers: [{ fringe: -0.12, volume: 0.14, length: 0.95 }] },
  wavy: { layers: [{ fringe: -0.34, sweep: 0.1, volume: 0.13, length: 2.4, wave: 0.06 }] },
  long: { layers: [{ fringe: -0.36, volume: 0.11, length: 2.9 }] },
  ponytail: { layers: [TIED], extras: ponytail },
  braid: { layers: [TIED], extras: braid },
  pigtails: { layers: [{ ...TIED, fringe: -0.14, volume: 0.09 }], extras: pigtails },
  bun: { layers: [TIED], extras: bun },
  bald: { layers: [] },
};

export function buildHair(look: AvatarLook, r: number, shape: HeadShape): Hair {
  const style = STYLES[look.hair];
  const m = hairMat(look.hairColor);
  const hatted = look.hat === "beanie" || look.hat === "cap";
  const hair: Hair = {
    group: new Group(),
    swing: [],
    coversEars: style.layers.some((l) => (l.length ?? 0) > 0),
  };
  for (const layer of style.layers) {
    const fitted = hatted ? { ...layer, volume: Math.min(layer.volume, 0.07), top: 0 } : layer;
    hair.group.add(sculpt(fitted, shape, r, m));
  }
  if (style.extras && !(hatted && look.hair === "bun")) {
    const pieces: Hair = { group: new Group(), swing: hair.swing, coversEars: false };
    pieces.group.scale.set(...shapeScale(look));
    style.extras(r, m, pieces);
    hair.group.add(pieces.group);
  }
  return hair;
}

// The sculpted surface ---------------------------------------------------------

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A sphere moved onto the hair shape; parts with no hair sink just under the skin. */
function sculpt(layer: Layer, shape: HeadShape, r: number, m: Material) {
  const geo = new SphereGeometry(1, 96, 72);
  const pos = geo.getAttribute("position");
  const d = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
    const p = hairPoint(layer, shape, d).multiplyScalar(r);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  geo.computeVertexNormals();
  const mesh = new Mesh(geo, m);
  mesh.castShadow = true;
  return mesh;
}

function hairPoint(layer: Layer, shape: HeadShape, d: Vector3): Vector3 {
  const ax = Math.atan2(d.x, d.z); // 0 in front, ±π at the back
  const ay = -Math.asin(Math.max(-1, Math.min(1, d.y))); // + is down
  const cover = coverage(layer, ax, ay);
  const inside = shape(d).multiplyScalar(0.96);
  if (cover <= 0) return inside;
  const hanging = (layer.length ?? 0) > 0 && ay > 0;
  const out = hanging ? hangPoint(layer, shape, ax, ay) : shellPoint(layer, shape, d, ax, ay);
  return inside.lerp(out, cover);
}

/** 1 where there is hair, 0 on the face and below the hairline, soft in between. */
function coverage(layer: Layer, ax: number, ay: number): number {
  const side = Math.abs(ax);
  const hairline = layer.fringe + 0.3 * (side / 1.2) ** 2 + (layer.sweep ?? 0) * ax;
  const onFace = smooth(-0.08, 0.06, ay - hairline) * (1 - smooth(1.05, 1.3, side));
  if ((layer.length ?? 0) > 0) return 1 - onFace;
  const ears = layer.sides ?? 0.1;
  const bottom = ears + ((layer.nape ?? 0.4) - ears) * smooth(1.6, 2.7, side);
  return (1 - onFace) * (1 - smooth(bottom - 0.05, bottom + 0.05, ay));
}

function shellPoint(layer: Layer, shape: HeadShape, d: Vector3, ax: number, ay: number) {
  const crown = (layer.top ?? 0) * smooth(0.2, -1.2, ay) * smooth(2.6, 0.5, Math.abs(ax));
  return shape(d).multiplyScalar(1.02 + layer.volume + crown + texture(layer, ax, ay));
}

/** Long hair: below the middle of the head it falls straight down, a little inwards. */
function hangPoint(layer: Layer, shape: HeadShape, ax: number, ay: number) {
  const t = ay / (Math.PI / 2);
  const rim = shape(new Vector3(Math.sin(ax), 0, Math.cos(ax)));
  const side = Math.abs(ax);
  // Hair in front of the shoulders is shorter than down the back.
  const length = (layer.length ?? 0) * (0.5 + 0.5 * smooth(1.5, 2.6, side));
  const spread = 1.02 + layer.volume + texture(layer, ax, ay) - t * 0.12 + smooth(0.6, 1, t) * 0.08;
  return new Vector3(rim.x * spread, -t * length, rim.z * spread);
}

/** Small ridges along the strands, plus waves or curls. */
function texture(layer: Layer, ax: number, ay: number) {
  const clumps = Math.sin(ax * 26) * 0.008;
  const wave = (layer.wave ?? 0) * Math.sin(ay * 7 + Math.sin(ax * 5) * 1.5);
  const curl = (layer.curl ?? 0) * Math.sin(ax * 14) * Math.sin(ay * 16);
  return clumps + wave + curl;
}

// Extra pieces -----------------------------------------------------------------

function tail(m: Material, length: number, radius: number, x: number, y: number, z: number) {
  return joint(x, y, z, limb(length, radius, m));
}

function ponytail(r: number, m: Material, h: Hair) {
  h.group.add(ellipsoid(r * 0.2, r * 0.2, r * 0.2, m, 0, r * 0.4, -r * 1.05));
  const t = tail(m, r * 1.6, r * 0.26, 0, r * 0.4, -r * 1.15);
  t.rotation.x = 0.25;
  h.group.add(t);
  h.swing.push(t);
}

function braid(r: number, m: Material, h: Hair) {
  const root = joint(0, r * 0.1, -r * 1.08);
  let parent = root;
  for (let i = 0; i < 7; i++) {
    const k = 1 - i * 0.06;
    const link = joint(0, i ? -r * 0.3 : 0, 0);
    const bead = ellipsoid(r * 0.2 * k, r * 0.2, r * 0.17 * k, m, 0, -r * 0.15, 0);
    bead.rotation.z = i % 2 ? 0.35 : -0.35;
    link.add(bead);
    parent.add(link);
    parent = link;
  }
  h.group.add(root);
  h.swing.push(root);
}

function pigtails(r: number, m: Material, h: Hair) {
  for (const s of [-1, 1]) {
    h.group.add(ellipsoid(r * 0.16, r * 0.16, r * 0.16, m, s * r * 0.92, r * 0.3, -r * 0.4));
    const t = tail(m, r * 1.2, r * 0.24, s * r * 1.0, r * 0.25, -r * 0.42);
    t.rotation.z = s * 0.25;
    h.group.add(t);
    h.swing.push(t);
  }
}

function bun(r: number, m: Material, h: Hair) {
  h.group.add(ellipsoid(r * 0.4, r * 0.38, r * 0.4, m, 0, r * 0.9, -r * 0.55));
}

function tufts(r: number, m: Material, h: Hair) {
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39;
    const up = 0.2 + (i / 16) * 1.0;
    const tuft = cone(
      r * 0.16,
      r * 0.38,
      m,
      Math.sin(a) * Math.sin(up) * r * 1.02,
      Math.cos(up) * r * 1.1,
      Math.cos(a) * Math.sin(up) * r * 1.02 - r * 0.05,
    );
    tuft.rotation.set(Math.cos(a) * up * 0.9, 0, -Math.sin(a) * up * 0.9);
    h.group.add(tuft);
  }
}

function spikes(r: number, m: Material, h: Hair) {
  const list = [
    [0, 1.1, 0.35, 0],
    [0.45, 1.0, 0.2, -0.5],
    [-0.45, 1.0, 0.2, 0.5],
    [0, 1.05, -0.3, 0],
    [0.4, 0.8, -0.5, -0.7],
    [-0.4, 0.8, -0.5, 0.7],
    [0, 0.85, 0.75, 0],
  ];
  for (const [x, y, z, tilt] of list) {
    const spike = cone(r * 0.22, r * 0.55, m, x * r, y * r, z * r);
    spike.rotation.set(z * 0.8, 0, tilt);
    h.group.add(spike);
  }
}

function fins(r: number, m: Material, h: Hair) {
  for (let i = 0; i < 7; i++) {
    const a = -0.7 + i * 0.4;
    const fin = ellipsoid(
      r * 0.08,
      r * 0.34,
      r * 0.17,
      m,
      0,
      Math.cos(a) * r * 1.12,
      Math.sin(a) * r * 1.12,
    );
    fin.rotation.x = a;
    h.group.add(fin);
  }
}

// Material ---------------------------------------------------------------------

/** Hair with fine strands painted in lighter and darker tones of its colour. */
function hairMat(color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = shade(color, i % 3 === 0 ? 0.22 : -0.22);
      ctx.globalAlpha = 0.25 + (i % 5) * 0.05;
      ctx.fillRect((i * 97) % 256, 0, 1, 64);
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(3, 1);
  return new MeshStandardMaterial({ map, roughness: 0.48, metalness: 0.05, side: DoubleSide });
}
