import {
  Bone,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  MeshStandardMaterial,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
  type Material,
  type Skeleton,
} from "three";

/**
 * Smooth skinned tubes for the body and clothes. A tube runs along a chain of
 * bones (e.g. hip → knee → ankle); its thickness comes from a profile, and the
 * skin bends smoothly at the joints instead of showing gaps like separate parts.
 */
export interface Tube {
  /** One bone per segment of the path. */
  bones: Bone[];
  /** The path: bones.length + 1 points, in the space of the rig's root. */
  points: Vector3[];
  /** Half-width (side to side) and half-depth (front to back) at t, 0..1 along the path. */
  profile: (t: number) => [number, number];
  from?: number;
  to?: number;
  capStart?: boolean;
  capEnd?: boolean;
  /** Extra thickness, e.g. so clothes sit on the skin. */
  offset?: number;
  /** Leave the front open by this many radians, e.g. for an open jacket. */
  frontGap?: number;
  rings?: number;
  radial?: number;
}

const BLEND = 0.05; // metres of soft bending either side of a joint
const CAP_RINGS = 5;

interface Ring {
  centre: Vector3;
  side: Vector3;
  front: Vector3;
  rx: number;
  rz: number;
  s: number; // distance along the path
  dir: Vector3;
}

export function skinnedTube(tube: Tube, material: Material, skeleton: Skeleton): SkinnedMesh {
  const path = measure(tube.points);
  const rings = makeRings(tube, path);
  const radial = tube.radial ?? 18;
  const geo = buildGeometry(rings, radial, tube.frontGap ?? 0);
  addSkinWeights(geo, rings, radial, tube, path, skeleton);
  if (tube.frontGap) (material as MeshStandardMaterial).side = DoubleSide;
  const mesh = new SkinnedMesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false; // the bounds move with the bones
  mesh.bind(skeleton);
  return mesh;
}

interface Path {
  lengths: number[]; // cumulative distance at each point
  total: number;
}

function measure(points: Vector3[]): Path {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  return { lengths, total: lengths[lengths.length - 1] };
}

function pointAt(points: Vector3[], path: Path, s: number) {
  let i = 0;
  while (i < points.length - 2 && s > path.lengths[i + 1]) i++;
  const a = points[i];
  const b = points[i + 1];
  const span = path.lengths[i + 1] - path.lengths[i] || 1;
  const k = Math.min(1, Math.max(0, (s - path.lengths[i]) / span));
  return { centre: a.clone().lerp(b, k), dir: b.clone().sub(a).normalize() };
}

/** The side and front directions of a ring around `dir`. Front always points to +z. */
function frame(dir: Vector3) {
  const side = new Vector3(1, 0, 0).addScaledVector(dir, -dir.x);
  if (side.lengthSq() < 1e-4) side.set(0, 0, 1).addScaledVector(dir, -dir.z);
  side.normalize();
  const front = new Vector3().crossVectors(side, dir).normalize();
  if (front.z < 0) front.negate();
  return { side, front };
}

function makeRings(tube: Tube, path: Path): Ring[] {
  const from = tube.from ?? 0;
  const to = tube.to ?? 1;
  const count = tube.rings ?? Math.max(8, Math.round(path.total * (to - from) * 60));
  const off = tube.offset ?? 0;
  const rings: Ring[] = [];
  for (let i = 0; i <= count; i++) {
    const t = from + ((to - from) * i) / count;
    const s = t * path.total;
    const { centre, dir } = pointAt(tube.points, path, s);
    const [rx, rz] = tube.profile(t);
    rings.push({ centre, ...frame(dir), rx: rx + off, rz: rz + off, s, dir });
  }
  if (tube.capStart) rings.unshift(...cap(rings[0], -1).reverse());
  if (tube.capEnd) rings.push(...cap(rings[rings.length - 1], 1));
  return rings;
}

/** Rounded end: rings that shrink and move outwards like half a sphere. `sign` -1 = start. */
function cap(edge: Ring, sign: number): Ring[] {
  const out: Ring[] = [];
  const depth = Math.min(edge.rx, edge.rz) * 0.9;
  for (let k = 1; k <= CAP_RINGS; k++) {
    const a = (k / CAP_RINGS) * (Math.PI / 2);
    const scale = Math.max(0.02, Math.cos(a));
    const centre = edge.centre.clone().addScaledVector(edge.dir, sign * depth * Math.sin(a));
    out.push({ ...edge, centre, rx: edge.rx * scale, rz: edge.rz * scale });
  }
  return out;
}

function buildGeometry(rings: Ring[], radial: number, gap: number) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const start = Math.PI / 2 + gap / 2; // the seam (or the gap) is at the front when there is a gap
  const sweep = Math.PI * 2 - gap;
  const begin = gap ? start : -Math.PI / 2; // otherwise the seam hides at the back
  rings.forEach((r, i) => {
    for (let j = 0; j <= radial; j++) {
      const a = begin + (sweep * j) / radial;
      const p = r.centre
        .clone()
        .addScaledVector(r.side, Math.cos(a) * r.rx)
        .addScaledVector(r.front, Math.sin(a) * r.rz);
      positions.push(p.x, p.y, p.z);
      uvs.push(j / radial, i / (rings.length - 1));
    }
  });
  const index: number[] = [];
  const row = radial + 1;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * row + j;
      const b = a + row;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  if (!gap) weldSeam(geo, rings.length, row);
  fixWinding(geo, rings);
  return geo;
}

/** Averages the normals where a closed tube's first and last columns meet, hiding the seam. */
function weldSeam(geo: BufferGeometry, ringCount: number, row: number) {
  const n = geo.getAttribute("normal");
  for (let i = 0; i < ringCount; i++) {
    const a = i * row;
    const b = a + row - 1;
    const v = new Vector3(
      n.getX(a) + n.getX(b),
      n.getY(a) + n.getY(b),
      n.getZ(a) + n.getZ(b),
    ).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
}

/** Makes the normals point outwards (the triangle order depends on the path direction). */
function fixWinding(geo: BufferGeometry, rings: Ring[]) {
  const n = geo.getAttribute("normal");
  const pos = geo.getAttribute("position");
  const mid = Math.floor(rings.length / 2);
  const row = pos.count / rings.length;
  const v = mid * row + Math.floor(row / 4);
  const out = new Vector3(pos.getX(v), pos.getY(v), pos.getZ(v)).sub(rings[mid].centre);
  const normal = new Vector3(n.getX(v), n.getY(v), n.getZ(v));
  if (out.dot(normal) >= 0) return;
  const index = geo.getIndex()!;
  for (let i = 0; i < index.count; i += 3) {
    const b = index.getX(i + 1);
    index.setX(i + 1, index.getX(i + 2));
    index.setX(i + 2, b);
  }
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
}

function addSkinWeights(
  geo: BufferGeometry,
  rings: Ring[],
  radial: number,
  tube: Tube,
  path: Path,
  skeleton: Skeleton,
) {
  const indices: number[] = [];
  const weights: number[] = [];
  const boneIndex = tube.bones.map((b) => skeleton.bones.indexOf(b));
  for (const r of rings) {
    const [a, b, k] = influence(r.s, path, boneIndex);
    for (let j = 0; j <= radial; j++) {
      indices.push(a, b, 0, 0);
      weights.push(1 - k, k, 0, 0);
    }
  }
  geo.setAttribute("skinIndex", new Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new Float32BufferAttribute(weights, 4));
}

/** Which two bones move a point at distance s, and how much of the second. */
export function influence(s: number, path: Path, bones: number[]): [number, number, number] {
  for (let j = 1; j < bones.length; j++) {
    const at = path.lengths[j];
    if (Math.abs(s - at) < BLEND)
      return [bones[j - 1], bones[j], smooth((s - at + BLEND) / (2 * BLEND))];
  }
  let i = 0;
  while (i < bones.length - 1 && s > path.lengths[i + 1]) i++;
  return [bones[i], bones[i], 0];
}

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/** Linear interpolation through [t, value] stations, for profiles. */
export function stations(points: [number, number, number][]): (t: number) => [number, number] {
  return (t) => {
    if (t <= points[0][0]) return [points[0][1], points[0][2]];
    for (let i = 1; i < points.length; i++) {
      const [t1, x1, z1] = points[i];
      const [t0, x0, z0] = points[i - 1];
      if (t <= t1) {
        const k = smooth((t - t0) / (t1 - t0 || 1));
        return [x0 + (x1 - x0) * k, z0 + (z1 - z0) * k];
      }
    }
    const last = points[points.length - 1];
    return [last[1], last[2]];
  };
}
