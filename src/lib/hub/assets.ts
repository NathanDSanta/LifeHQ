import type { AnimationClip, Group } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { FileStore } from "../fs/types";
import { joinPath } from "../fs/path";
import { BUILTIN_MAPS, type MapDef } from "./maps";

/**
 * Your own Blender models live in the vault:
 *   .lifehq/maps/<name>.glb        rooms
 *   .lifehq/characters/<name>.glb  characters
 *   .lifehq/pets/<name>.glb        pets
 */
export type AssetKind = "maps" | "characters" | "pets";

export interface Model {
  scene: Group;
  animations: AnimationClip[];
}

const folder = (kind: AssetKind) => joinPath(".lifehq", kind);

export async function listModels(store: FileStore, kind: AssetKind): Promise<string[]> {
  const entries = await store.list(folder(kind));
  return entries
    .filter((e) => e.name.toLowerCase().endsWith(".glb"))
    .map((e) => e.name.slice(0, -4));
}

export async function loadModel(store: FileStore, kind: AssetKind, name: string): Promise<Model> {
  const bytes = await store.readBytes(joinPath(folder(kind), `${name}.glb`));
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  const gltf = await new GLTFLoader().parseAsync(buffer, "");
  gltf.scene.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return { scene: gltf.scene, animations: gltf.animations };
}

/** Copies a .glb you picked into the vault, so it syncs with your notes. */
export async function importModel(store: FileStore, kind: AssetKind, file: File): Promise<string> {
  const name = file.name.replace(/\.glb$/i, "");
  await store.writeBytes(
    joinPath(folder(kind), `${name}.glb`),
    new Uint8Array(await file.arrayBuffer()),
  );
  return name;
}

export function customMap(store: FileStore, name: string): MapDef {
  return {
    id: `custom:${name}`,
    name,
    description: "Your own room from Blender.",
    build: async () => ({ root: (await loadModel(store, "maps", name)).scene }),
  };
}

/** The room for a saved map id: built-in, or "custom:<name>" from your vault. */
export function mapFor(id: string, store: FileStore | null): MapDef {
  if (id.startsWith("custom:") && store) return customMap(store, id.slice("custom:".length));
  return BUILTIN_MAPS.find((m) => m.id === id) ?? BUILTIN_MAPS[0];
}
