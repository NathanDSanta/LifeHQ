import { Vector3 } from "three";
import type { AvatarLook, FaceShape, NoseStyle } from "./look";

/**
 * The head is a sphere pushed into a face shape: a narrower jaw, a chin, cheek
 * bones and a rounder back of the head. The same function shapes the head, the
 * face decal and anything placed on the face, so they always line up.
 */
const SHAPES: Record<FaceShape, { scale: [number, number, number]; narrow: number; chin: number }> =
  {
    oval: { scale: [0.9, 1.08, 1], narrow: 0.22, chin: 0.05 },
    round: { scale: [0.97, 1.0, 1], narrow: 0.1, chin: 0.02 },
    square: { scale: [0.95, 1.03, 1], narrow: 0.02, chin: 0.03 },
    heart: { scale: [0.94, 1.06, 1], narrow: 0.34, chin: 0.07 },
    long: { scale: [0.86, 1.16, 0.98], narrow: 0.22, chin: 0.06 },
  };

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export type HeadShape = (dir: Vector3) => Vector3;

/** Returns a function from a direction (unit vector) to a point on the head of radius 1. */
export function headShape(look: AvatarLook): HeadShape {
  const s = SHAPES[look.face];
  const narrow = Math.max(0, s.narrow + (0.5 - look.jaw) * 0.3);
  const cheeks = (look.cheeks - 0.3) * 0.1;
  return (d) => {
    const lower = smooth(0, -1, d.y);
    let x = d.x * (1 - narrow * lower);
    let y = d.y * (d.y < 0 ? 0.92 : 1);
    let z = d.z;
    if (d.z > 0) {
      const chin = smooth(-0.55, -0.95, d.y) * smooth(0.2, 0.8, d.z);
      z += s.chin * chin;
      y -= s.chin * chin * 0.6;
      const cheek =
        Math.exp(-((d.y + 0.12) ** 2) / 0.03) *
        smooth(0.3, 0.7, Math.abs(d.x)) *
        smooth(0, 0.5, d.z);
      x *= 1 + cheeks * cheek;
      z *= 1 - 0.04 * smooth(0.6, 0.95, d.z) * (1 - lower); // slightly flatter face
    } else {
      z *= 1.08 - 0.25 * smooth(-0.3, -0.9, d.y); // the back of the skull, tucking into the neck
      y += 0.03 * smooth(0, -0.6, d.z) * smooth(-0.3, 0.5, d.y);
    }
    const bump = 1 + features(d.x, d.y, d.z);
    return new Vector3(x * s.scale[0] * bump, y * s.scale[1] * bump, z * s.scale[2] * bump);
  };

  /** The nose, brow ridge, eye sockets and lips, sculpted into the head. */
  function features(dx: number, dy: number, dz: number) {
    if (dz <= 0.2) return 0;
    const ax = Math.atan2(dx, dz);
    const ay = -Math.asin(dy);
    return nose(ax, ay) + brows(ax, ay) + sockets(ax, ay) + mouth(ax, ay);
  }

  function nose(ax: number, ay: number) {
    const n = NOSES[look.nose];
    const k = 0.75 + look.noseSize * 0.5;
    const w = n.width * (0.85 + look.noseSize * 0.3);
    const across = Math.exp(-((ax / w) ** 2));
    // The bridge rises from between the eyes to the tip, then drops back to the lip.
    const ridge = smooth(0.0, n.tipY, ay) * (1 - smooth(n.tipY - 0.03, n.tipY + 0.17, ay));
    const tip = gauss(ax, ay - n.tipY + 0.02, w * n.bulb, 0.05) * 0.35;
    const wings = [-1, 1].reduce(
      (sum, s) => sum + gauss(ax - s * w * 1.25, ay - n.tipY + 0.01, 0.045, 0.035) * 0.3,
      0,
    );
    return (ridge * across * n.height + (tip + wings) * n.height) * k;
  }

  function brows(ax: number, ay: number) {
    return gauss(ax, ay + 0.14, 0.38, 0.06) * 0.018;
  }

  function sockets(ax: number, ay: number) {
    const x = 0.29 + look.eyeSpacing * 0.1;
    return -(gauss(ax - x, ay - 0.03, 0.12, 0.08) + gauss(ax + x, ay - 0.03, 0.12, 0.08)) * 0.03;
  }

  function mouth(ax: number, ay: number) {
    const w = 0.12 + look.mouthWidth * 0.07;
    return gauss(ax, ay - 0.56, w, 0.05) * (0.012 + look.lips * 0.014);
  }
}

const gauss = (x: number, y: number, sx: number, sy: number) =>
  Math.exp(-((x / sx) ** 2) - (y / sy) ** 2);

/** Nose shapes: width (radians), tip height (down from the eyes), how far it sticks out. */
const NOSES: Record<NoseStyle, { width: number; tipY: number; height: number; bulb: number }> = {
  button: { width: 0.06, tipY: 0.3, height: 0.09, bulb: 1.5 },
  straight: { width: 0.055, tipY: 0.32, height: 0.12, bulb: 1.1 },
  wide: { width: 0.085, tipY: 0.31, height: 0.1, bulb: 1.4 },
  pointy: { width: 0.048, tipY: 0.32, height: 0.13, bulb: 0.9 },
  small: { width: 0.045, tipY: 0.28, height: 0.075, bulb: 1.2 },
};

/** Direction for a point on the face canvas: x and y in radians from the front centre. */
export function faceDir(ax: number, ay: number) {
  const theta = Math.PI / 2 + ay; // from the top
  const phi = Math.PI / 2 + ax; // three.js sphere: phi = π/2 is the front, x grows with phi
  return new Vector3(
    -Math.cos(phi) * Math.sin(theta),
    Math.cos(theta),
    Math.sin(phi) * Math.sin(theta),
  );
}

/** Overall stretch of a face shape, used to fit hair and hats. */
export function shapeScale(look: AvatarLook): [number, number, number] {
  return SHAPES[look.face].scale;
}
