import { Group, type Material } from "three";
import { cone, ellipsoid, joint, limb, shell, skinMat } from "../shapes";
import type { AvatarLook, HairStyle } from "./look";

/**
 * Hair is built from a "cap" (a tilted sphere shell over the top and back of the
 * head) plus pieces per style. Pieces in `swing` sway as the character moves.
 */
export interface Hair {
  group: Group;
  swing: Group[];
}

/** The face stays open from the brows down: the cap tilts back. */
const CAP_TILT = -0.45;

function cap(r: number, m: Material, scale = 1.08, thetaLength = 1.45) {
  const c = shell(r * scale, m, { thetaLength });
  c.rotation.x = CAP_TILT;
  return c;
}

/** Hair that hangs around the head but leaves the face open, down to `reach` radians. */
function curtain(r: number, m: Material, reach: number) {
  const open = 0.85;
  const c = shell(r * 1.12, m, {
    phiStart: Math.PI / 2 + open,
    phiLength: Math.PI * 2 - open * 2,
    thetaLength: reach,
  });
  return c;
}

function tail(m: Material, length: number, radius: number, x: number, y: number, z: number) {
  const pivot = joint(x, y, z, limb(length, radius, m));
  return pivot;
}

type Builder = (r: number, m: Material, out: Hair) => void;

const STYLES: Record<HairStyle, Builder> = {
  short: (r, m, h) => {
    h.group.add(cap(r, m), ellipsoid(r * 0.75, r * 0.32, r * 0.45, m, 0, r * 0.6, r * 0.55));
    for (const s of [-1, 1])
      h.group.add(ellipsoid(r * 0.12, r * 0.3, r * 0.2, m, s * r * 0.95, r * 0.1, r * 0.1));
  },
  buzz: (r, m, h) => h.group.add(cap(r, m, 1.03, 1.5)),
  spiky: (r, m, h) => {
    h.group.add(cap(r, m));
    const spikes = [
      [0, 1.1, 0.3, 0],
      [0.45, 1, 0.2, -0.5],
      [-0.45, 1, 0.2, 0.5],
      [0, 1, -0.4, 0],
      [0.4, 0.8, -0.5, -0.7],
      [-0.4, 0.8, -0.5, 0.7],
      [0, 0.85, 0.75, 0],
    ];
    for (const [x, y, z, tilt] of spikes) {
      const spike = cone(r * 0.25, r * 0.6, m, x * r, y * r, z * r);
      spike.rotation.set(z * 0.8, 0, tilt);
      h.group.add(spike);
    }
  },
  curly: (r, m, h) => {
    h.group.add(cap(r, m, 1.06));
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const up = 0.15 + (i / 26) * 1.3;
      const x = Math.cos(a) * Math.sin(up) * r * 1.08;
      const z = Math.sin(a) * Math.sin(up) * r * 1.08 - r * 0.1;
      const y = Math.cos(up) * r * 1.08 + r * 0.05;
      if (z > r * 0.45 && y < r * 0.55) continue; // keep the face clear
      h.group.add(ellipsoid(r * 0.24, r * 0.24, r * 0.24, m, x, y, z));
    }
  },
  afro: (r, m, h) => {
    h.group.add(cap(r, m), ellipsoid(r * 1.3, r * 1.15, r * 1.25, m, 0, r * 0.55, -r * 0.35));
  },
  mohawk: (r, m, h) => {
    h.group.add(cap(r, m, 1.02, 1.45));
    for (let i = 0; i < 6; i++) {
      const a = -0.6 + i * 0.42;
      const fin = ellipsoid(
        r * 0.08,
        r * 0.35,
        r * 0.18,
        m,
        0,
        Math.cos(a) * r * 1.15,
        Math.sin(a) * r * 1.15,
      );
      fin.rotation.x = a;
      h.group.add(fin);
    }
  },
  bob: (r, m, h) => {
    h.group.add(
      cap(r, m),
      curtain(r, m, 2.05),
      ellipsoid(r * 0.8, r * 0.3, r * 0.42, m, 0, r * 0.62, r * 0.55),
    );
  },
  long: (r, m, h) => {
    h.group.add(
      cap(r, m),
      curtain(r, m, 2.15),
      ellipsoid(r * 0.8, r * 0.3, r * 0.42, m, 0, r * 0.62, r * 0.55),
    );
    const back = tail(m, r * 2.2, r * 0.75, 0, -r * 0.3, -r * 0.55);
    back.scale.z = 0.4;
    h.group.add(back);
    h.swing.push(back);
  },
  ponytail: (r, m, h) => {
    h.group.add(cap(r, m), ellipsoid(r * 0.2, r * 0.2, r * 0.2, m, 0, r * 0.35, -r * 1.02));
    const t = tail(m, r * 1.6, r * 0.28, 0, r * 0.35, -r * 1.15);
    h.group.add(t);
    h.swing.push(t);
  },
  pigtails: (r, m, h) => {
    h.group.add(cap(r, m), ellipsoid(r * 0.8, r * 0.3, r * 0.42, m, 0, r * 0.62, r * 0.55));
    for (const s of [-1, 1]) {
      const t = tail(m, r * 1.3, r * 0.27, s * r * 0.95, r * 0.25, -r * 0.35);
      t.rotation.z = s * 0.3;
      h.group.add(t);
      h.swing.push(t);
    }
  },
  bun: (r, m, h) => {
    h.group.add(cap(r, m), ellipsoid(r * 0.42, r * 0.4, r * 0.42, m, 0, r * 0.95, -r * 0.5));
  },
  bald: () => {},
};

export function buildHair(look: AvatarLook, r: number): Hair {
  const hair: Hair = { group: new Group(), swing: [] };
  STYLES[look.hair](r, skinMat(look.hairColor, 0.7), hair);
  return hair;
}
