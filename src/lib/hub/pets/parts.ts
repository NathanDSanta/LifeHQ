import { Group, type Material } from "three";
import { cone, ellipsoid, joint, limb, shinyMat } from "../shapes";

/** Two shiny eyes with a highlight. The returned group is scaled on y to blink. */
export function eyes(color: string, r: number, spread: number, y: number, z: number) {
  const group = new Group();
  const iris = shinyMat(color);
  const pupil = shinyMat("#0d0b0e");
  const shine = shinyMat("#ffffff");
  for (const s of [-1, 1]) {
    const eye = new Group();
    eye.position.set(s * spread, y, z);
    eye.add(ellipsoid(r, r, r * 0.6, iris));
    eye.add(ellipsoid(r * 0.55, r * 0.75, r * 0.4, pupil, 0, 0, r * 0.35));
    eye.add(ellipsoid(r * 0.25, r * 0.25, r * 0.2, shine, r * 0.3, r * 0.35, r * 0.55));
    group.add(eye);
  }
  return group;
}

/** Pointy, floppy or long ears on both sides of a head of radius r. */
export function ears(kind: string, r: number, size: number, outer: Material, inner: Material) {
  const group = new Group();
  for (const s of [-1, 1]) {
    if (kind === "pointy") {
      const ear = cone(r * 0.38 * size, r * 0.75 * size, outer, s * r * 0.55, r * 0.85, -r * 0.05);
      ear.rotation.z = -s * 0.3;
      const inside = cone(r * 0.22 * size, r * 0.5 * size, inner, s * r * 0.55, r * 0.8, r * 0.05);
      inside.rotation.z = -s * 0.3;
      group.add(ear, inside);
    } else if (kind === "floppy") {
      const ear = ellipsoid(
        r * 0.22 * size,
        r * 0.55 * size,
        r * 0.4 * size,
        outer,
        s * r * 0.9,
        r * 0.05,
        -r * 0.05,
      );
      ear.rotation.z = s * 0.25;
      group.add(ear);
    } else if (kind === "long") {
      const pivot = joint(s * r * 0.35, r * 0.8, -r * 0.1);
      const ear = ellipsoid(
        r * 0.24 * size,
        r * 0.9 * size,
        r * 0.14 * size,
        outer,
        0,
        r * 0.8 * size,
        0,
      );
      const inside = ellipsoid(
        r * 0.14 * size,
        r * 0.7 * size,
        r * 0.05 * size,
        inner,
        0,
        r * 0.8 * size,
        r * 0.1 * size,
      );
      pivot.add(ear, inside);
      pivot.rotation.z = -s * 0.15;
      pivot.userData.earPivot = true;
      group.add(pivot);
    } else if (kind === "round") {
      group.add(
        ellipsoid(
          r * 0.28 * size,
          r * 0.28 * size,
          r * 0.12 * size,
          outer,
          s * r * 0.6,
          r * 0.75,
          0,
        ),
      );
      group.add(
        ellipsoid(
          r * 0.18 * size,
          r * 0.18 * size,
          r * 0.06 * size,
          inner,
          s * r * 0.6,
          r * 0.75,
          r * 0.06,
        ),
      );
    }
  }
  return group;
}

/** A tail as a chain of segments, so it can curl and wag. Returns the joints, base first. */
export function tailChain(segments: number, length: number, radius: number, material: Material) {
  const joints: Group[] = [];
  const seg = length / segments;
  let parent: Group | null = null;
  for (let i = 0; i < segments; i++) {
    const r = radius * (1 - (i / segments) * 0.45);
    const j = joint(0, parent ? -seg : 0, 0, limb(seg, r, material));
    if (parent) parent.add(j);
    parent = j;
    joints.push(j);
  }
  return joints;
}
