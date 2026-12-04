import {
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  type ColorRepresentation,
  type Material,
  type Object3D,
} from "three";

/**
 * Tiny shape helpers for the built-in characters and pets. Sizes are in metres.
 * Every mesh casts a shadow so the little people sit nicely in the rooms.
 */

export function skinMat(color: ColorRepresentation, roughness = 0.6) {
  return new MeshStandardMaterial({ color, roughness, metalness: 0 });
}

export function clothMat(color: ColorRepresentation) {
  return new MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });
}

export function shinyMat(color: ColorRepresentation) {
  return new MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.1 });
}

function shadowed<T extends Mesh>(mesh: T): T {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A sphere stretched into an egg shape, centred at (x, y, z). */
export function ellipsoid(
  rx: number,
  ry: number,
  rz: number,
  material: Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = shadowed(new Mesh(new SphereGeometry(1, 24, 16), material));
  mesh.scale.set(rx, ry, rz);
  mesh.position.set(x, y, z);
  return mesh;
}

/** A capsule hanging down from its top end, for arms, legs and tails. */
export function limb(length: number, radius: number, material: Material) {
  const mesh = shadowed(new Mesh(new CapsuleGeometry(radius, length, 6, 14), material));
  mesh.position.y = -length / 2;
  return mesh;
}

/** A tube (open cylinder) hanging down from its top, for sleeves and trouser legs. */
export function tube(length: number, top: number, bottom: number, material: Material, y = 0) {
  const geo = new CylinderGeometry(top, bottom, length, 18, 1, false);
  const mesh = shadowed(new Mesh(geo, material));
  mesh.position.y = y - length / 2;
  return mesh;
}

/** A smooth body part turned from a profile of [radius, height] pairs, squashed front to back. */
export function lathe(profile: [number, number][], material: Material, depth = 0.72) {
  const points = profile.map(([r, y]) => new Vector2(r, y));
  const mesh = shadowed(new Mesh(new LatheGeometry(points, 28), material));
  mesh.scale.z = depth;
  return mesh;
}

export function cone(radius: number, height: number, material: Material, x = 0, y = 0, z = 0) {
  const mesh = shadowed(new Mesh(new ConeGeometry(radius, height, 14), material));
  mesh.position.set(x, y, z);
  return mesh;
}

export function ring(radius: number, tube: number, material: Material, sides = 24) {
  return shadowed(new Mesh(new TorusGeometry(radius, tube, 8, sides), material));
}

/** Part of a sphere shell: used for hair caps and hoods. Angles in radians. */
export function shell(
  radius: number,
  material: Material,
  { phiStart = 0, phiLength = Math.PI * 2, thetaLength = Math.PI / 2 } = {},
) {
  const geo = new SphereGeometry(radius, 32, 18, phiStart, phiLength, 0, thetaLength);
  const mesh = shadowed(new Mesh(geo, material));
  if (phiLength < Math.PI * 2) (mesh.material as MeshStandardMaterial).side = DoubleSide;
  return mesh;
}

/** Groups parts under one pivot, like a bone. */
export function joint(x = 0, y = 0, z = 0, ...parts: Object3D[]) {
  const g = new Group();
  g.position.set(x, y, z);
  if (parts.length) g.add(...parts);
  return g;
}

/** Frees the GPU memory of everything under `root`. */
export function disposeTree(root: Object3D) {
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      (m as MeshStandardMaterial).map?.dispose();
      m.dispose();
    }
  });
}
