import { Float32BufferAttribute, Matrix3, Vector3, type Object3D, type SkinnedMesh } from "three";

/**
 * A bust-size shape for the female body, made at load time: every vertex near
 * the chest (skin and clothes alike) gets an offset that pushes it forward,
 * strongest in the middle of each breast and fading out smoothly. The offset is
 * a morph target, so the slider just sets its strength.
 */

/** Breast centres relative to the upper-chest bone, in metres (the body faces +z). */
const CENTRE = new Vector3(0.07, -0.045, 0.14);
const RADIUS = 0.09;
/** How far the front of the chest moves at full strength. */
const DEPTH = 0.065;

/** Adds the bust shape to every mesh that reaches the chest, with a strength from -1 to 1. */
export function applyBust(model: Object3D, chest: Object3D, strength: number) {
  if (Math.abs(strength) < 0.01) return;
  model.updateMatrixWorld(true);
  const origin = chest.getWorldPosition(new Vector3());
  const centres = [-1, 1].map((side) =>
    origin.clone().add(new Vector3(CENTRE.x * side, CENTRE.y, CENTRE.z)),
  );
  model.traverse((o) => {
    const mesh = o as SkinnedMesh;
    if (mesh.isSkinnedMesh) shapeMesh(mesh, centres, strength);
  });
}

function shapeMesh(mesh: SkinnedMesh, centres: Vector3[], strength: number) {
  const offsets = bustOffsets(mesh, centres);
  if (!offsets) return;
  // Kit geometry is shared between characters, so give this one its own copy.
  mesh.geometry = mesh.geometry.clone();
  mesh.geometry.morphAttributes.position = [new Float32BufferAttribute(offsets, 3)];
  mesh.geometry.morphTargetsRelative = true;
  mesh.updateMorphTargets();
  mesh.morphTargetInfluences![0] = strength;
}

/** Per-vertex offsets in the mesh's own space, or null when no vertex is near the chest. */
function bustOffsets(mesh: SkinnedMesh, centres: Vector3[]): Float32Array | null {
  const count = mesh.geometry.attributes.position.count;
  const offsets = new Float32Array(count * 3);
  const probe = axisProbe(mesh);
  const p = new Vector3();
  let touched = false;
  for (let i = 0; i < count; i++) {
    probe.at(i, p);
    const push = Math.max(...centres.map((c) => falloff(p, c)));
    if (push < 0.01) continue;
    touched = true;
    const move = new Vector3(0, -0.15, 1).multiplyScalar(push * DEPTH);
    const J = probe.toModel(i);
    move.applyMatrix3(J.invert()).toArray(offsets, i * 3);
  }
  probe.done();
  return touched ? offsets : null;
}

/**
 * Asks three.js itself how the mesh's geometry maps into the model: three
 * unit morph targets (one per axis) show where a nudge of a vertex ends up
 * after skinning, which also covers quantized and rotated kit meshes.
 */
function axisProbe(mesh: SkinnedMesh) {
  const geometry = mesh.geometry;
  const count = geometry.attributes.position.count;
  const saved = [geometry.morphAttributes.position, geometry.morphTargetsRelative] as const;
  geometry.morphAttributes.position = [0, 1, 2].map((axis) => {
    const unit = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) unit[i * 3 + axis] = 1;
    return new Float32BufferAttribute(unit, 3);
  });
  geometry.morphTargetsRelative = true;
  mesh.morphTargetInfluences = [0, 0, 0];
  const world = (i: number, out: Vector3) =>
    mesh.getVertexPosition(i, out).applyMatrix4(mesh.matrixWorld);
  return {
    at: world,
    toModel(i: number): Matrix3 {
      const base = world(i, new Vector3());
      const columns = [0, 1, 2].map((axis) => {
        mesh.morphTargetInfluences = [0, 0, 0];
        mesh.morphTargetInfluences[axis] = 1;
        const moved = world(i, new Vector3()).sub(base);
        mesh.morphTargetInfluences[axis] = 0;
        return moved;
      });
      return new Matrix3().set(
        columns[0].x,
        columns[1].x,
        columns[2].x,
        columns[0].y,
        columns[1].y,
        columns[2].y,
        columns[0].z,
        columns[1].z,
        columns[2].z,
      );
    },
    done() {
      if (saved[0]) geometry.morphAttributes.position = saved[0];
      else delete geometry.morphAttributes.position;
      geometry.morphTargetsRelative = saved[1];
      mesh.updateMorphTargets();
    },
  };
}

/** 1 at the centre, fading to 0 at the edge; only the front of the chest moves. */
function falloff(p: Vector3, centre: Vector3): number {
  if (p.z < centre.z - 0.05) return 0;
  const d = p.distanceTo(centre) / RADIUS;
  return Math.exp(-d * d * 2);
}
