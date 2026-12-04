import { Box3, Group, Vector3, type Mesh, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Part } from "./types";

/**
 * Furniture models from free asset packs (see public/rooms/CREDITS.md). Each
 * pack was made at its own size, so each has a scale that brings it to metres.
 */
const PACK_SCALE: Record<string, number> = {
  kk: 0.62,
  kf: 1.8,
  ks: 1.7,
  kn: 1.6,
  kh: 1,
  kg: 1.2,
  kt: 1,
  kv: 1.8,
  kp: 1.4,
};

const BASE = `${import.meta.env?.BASE_URL ?? "/"}rooms/`;
const loader = new GLTFLoader();
const cache = new Map<string, Promise<Object3D>>();

/** A fresh copy of a model, standing on the floor with its middle at the origin. */
export async function loadFurniture(name: string, extraScale = 1): Promise<Object3D> {
  let model = cache.get(name);
  if (!model) {
    model = loader.loadAsync(`${BASE}${name}.glb`).then((gltf) => gltf.scene);
    cache.set(name, model);
  }
  const copy = (await model).clone();
  copy.scale.setScalar((PACK_SCALE[name.split("-")[0]] ?? 1) * extraScale);
  return grounded(copy);
}

function grounded(model: Object3D): Object3D {
  const box = new Box3().setFromObject(model);
  const centre = box.getCenter(new Vector3());
  model.position.set(-centre.x, -box.min.y, -centre.z);
  model.traverse((o) => {
    if (!(o as Mesh).isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
  });
  const holder = new Group();
  holder.add(model);
  return holder;
}

/** Loads and places the models of a piece. */
export async function loadParts(parts: Part[]): Promise<Object3D[]> {
  return Promise.all(
    parts.map(async (part) => {
      const model = await loadFurniture(part.m, part.s);
      model.position.set(...(part.at ?? [0, 0, 0]));
      model.rotation.y = part.turn ?? 0;
      return model;
    }),
  );
}

/** Many copies of scenery models scattered around: [model, x, z, turn, scale]. */
export type Scatter = [string, number, number, number?, number?];

export async function scatter(items: Scatter[], y = 0): Promise<Group> {
  const group = new Group();
  const models = await Promise.all(items.map(([m, , , , s]) => loadFurniture(m, s)));
  models.forEach((model, i) => {
    const [, x, z, turn = 0] = items[i];
    model.position.set(x, y, z);
    model.rotation.y = turn;
    group.add(model);
  });
  return group;
}
