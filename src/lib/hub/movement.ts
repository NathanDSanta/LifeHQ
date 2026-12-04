/** Flat 2D maths on the floor plane (x, z). Kept free of Three.js so it is easy to test. */
export interface Vec2 {
  x: number;
  z: number;
}

export interface Box2 {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** Moves from `from` towards `to` by at most `step`. */
export function stepTowards(from: Vec2, to: Vec2, step: number): Vec2 {
  const d = distance(from, to);
  if (d <= step || d === 0) return { ...to };
  return { x: from.x + ((to.x - from.x) / d) * step, z: from.z + ((to.z - from.z) / d) * step };
}

export function grow(box: Box2, by: number): Box2 {
  return { minX: box.minX - by, maxX: box.maxX + by, minZ: box.minZ - by, maxZ: box.maxZ + by };
}

export function inside(p: Vec2, box: Box2): boolean {
  return p.x > box.minX && p.x < box.maxX && p.z > box.minZ && p.z < box.maxZ;
}

export function clampTo(p: Vec2, box: Box2): Vec2 {
  return {
    x: Math.min(box.maxX, Math.max(box.minX, p.x)),
    z: Math.min(box.maxZ, Math.max(box.minZ, p.z)),
  };
}

/**
 * Where the character may actually go: inside the floor and outside furniture.
 * If the full move is blocked, it tries sliding along one axis at a time.
 */
export function resolveMove(from: Vec2, to: Vec2, floor: Box2, solids: Box2[]): Vec2 {
  const free = (p: Vec2) => !solids.some((s) => inside(p, s));
  const target = clampTo(to, floor);
  if (free(target)) return target;
  const slideX = clampTo({ x: to.x, z: from.z }, floor);
  if (free(slideX)) return slideX;
  const slideZ = clampTo({ x: from.x, z: to.z }, floor);
  if (free(slideZ)) return slideZ;
  return from;
}

/** The first spot around `centre` that is on the floor and outside furniture. */
export function freeSpotNear(centre: Vec2, floor: Box2, solids: Box2[]): Vec2 {
  const offsets = [
    [0.8, 0.6],
    [-0.8, 0.6],
    [0.8, -0.6],
    [-0.8, -0.6],
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ];
  for (const [dx, dz] of offsets) {
    const spot = clampTo({ x: centre.x + dx, z: centre.z + dz }, floor);
    if (!solids.some((s) => inside(spot, s))) return spot;
  }
  return centre;
}

/** The point just in front of a piece of furniture that is closest to the character. */
export function approachPoint(from: Vec2, box: Box2, gap: number): Vec2 {
  return clampTo(from, grow(box, gap));
}

/** Turns screen directions (right, up) into floor directions for the isometric camera. */
export function screenToFloor(right: number, up: number): Vec2 {
  const s = Math.SQRT1_2;
  return { x: (right - up) * s, z: (-right - up) * s };
}
