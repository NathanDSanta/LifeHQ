import { AnimationClip, SRGBColorSpace, TextureLoader, type Object3D, type Texture } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Body, FacePart, Slot } from "./look";

/**
 * The character kit in public/character, made by tools/character/build.mjs:
 * bodies, clothes, hair and face pictures (Decentraland avatar assets,
 * Apache-2.0) and animations (Quaternius Universal Animation Library, CC0).
 */
export interface Catalog {
  bodies: Record<
    Body,
    { glb: string; materials: { name: string; tex: string | null }[]; anims: string }
  >;
  slots: Record<Slot, Style[]>;
  face: Record<FacePart, FacePicture[]>;
}

/** One garment, hairstyle or accessory. Colour versions of the same mesh are its variants. */
export interface Style {
  id: string;
  name: string;
  /** Body regions it covers, hidden so they don't poke through. */
  hides: string[];
  /** Slots it takes over: a hat that hides the hair, a suit that includes trousers. */
  replaces?: Slot[];
  /** The seasons it suits, for the creator's season filter. */
  seasons?: Season[];
  glb: Record<Body, string>;
  /** Material names in the GLB, in the order of each variant's textures. */
  materials: Record<Body, string[]>;
  variants: Variant[];
}

export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];

export interface Variant {
  id: string;
  name: string;
  thumb: string | null;
  tex: Record<Body, (string | null)[]>;
}

export interface FacePicture {
  id: string;
  name: string;
  tex: string;
  thumb: string | null;
}

const BASE = `${import.meta.env?.BASE_URL ?? "/"}character/`;
export const kitUrl = (path: string) => BASE + path;

let catalog: Promise<Catalog> | null = null;
const models = new Map<string, Promise<Object3D>>();
const textures = new Map<string, Texture>();
const loading = new Map<string, Promise<void>>();
const clips = new Map<string, Promise<AnimationClip[]>>();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export function loadCatalog(): Promise<Catalog> {
  catalog ??= fetch(kitUrl("catalog.json")).then((r) => r.json());
  return catalog;
}

/** A fresh copy of a kit model, with its own bones. */
export async function loadModel(path: string): Promise<Object3D> {
  let model = models.get(path);
  if (!model) {
    model = loader.loadAsync(kitUrl(path)).then((gltf) => gltf.scene);
    models.set(path, model);
  }
  return clone(await model);
}

/** A kit texture, shared by everyone who uses it. glTF textures are not flipped. */
export function kitTexture(path: string): Texture {
  let tex = textures.get(path);
  if (!tex) {
    let done = () => {};
    loading.set(path, new Promise<void>((resolve) => (done = resolve)));
    tex = new TextureLoader().load(kitUrl(path), done, undefined, done);
    tex.flipY = false;
    tex.colorSpace = SRGBColorSpace;
    textures.set(path, tex);
  }
  return tex;
}

/** Resolves once these textures have loaded (or failed), so nothing shows up blank. */
export function texturesLoaded(paths: Iterable<string>): Promise<unknown> {
  return Promise.all([...paths].map((p) => (kitTexture(p), loading.get(p))));
}

/** The animations made for one body. */
export function loadClips(path: string): Promise<AnimationClip[]> {
  let list = clips.get(path);
  if (!list) {
    list = fetch(kitUrl(path))
      .then((r) => r.json())
      .then((json: Record<string, unknown>) =>
        Object.values(json).map((c) => AnimationClip.parse(c as never)),
      );
    clips.set(path, list);
  }
  return list;
}

/** Finds the style and variant a saved variant id belongs to. */
export function findVariant(
  styles: Style[],
  id: string | undefined,
): { style: Style; variant: Variant } | null {
  if (!id) return null;
  for (const style of styles) {
    const variant = style.variants.find((v) => v.id === id);
    if (variant) return { style, variant };
  }
  return null;
}
