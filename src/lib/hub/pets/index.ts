import {
  AnimationMixer,
  Group,
  LoopRepeat,
  type AnimationAction,
  type AnimationClip,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { coatOf, kindOf, type Kind, type PetLook } from "./look";
import { coatTexture } from "./recolour";
import type { PetBody, PetFrame, PetMood } from "./types";

interface Family {
  /** Brings the pack's models to a pet's size in metres. */
  scale: number;
  speed: number;
  runSpeed: number;
  /** The animation for each mood, with how fast it plays. */
  clips: Record<PetMood, [name: string, pace: number]>;
}

const FAMILIES: Record<Kind["family"], Family> = {
  plush: {
    scale: 0.95,
    speed: 0.55,
    runSpeed: 1.7,
    clips: {
      idle: ["idle", 1],
      walk: ["walk", 1.7],
      run: ["run", 1.5],
      sit: ["sit", 1],
      sleep: ["sleep", 1],
      happy: ["jump", 1],
    },
  },
  cube: {
    scale: 0.3,
    speed: 0.8,
    runSpeed: 1.8,
    clips: {
      idle: ["idle", 0.8],
      walk: ["walk", 1],
      run: ["run", 0.8],
      sit: ["idle", 0.4],
      sleep: ["static", 1],
      happy: ["dance", 1],
    },
  },
};

/** Animations that stand in when a model lacks one (the owl flies instead of running). */
const INSTEAD: Record<string, string> = { run: "fly" };
const FADE = 0.25;

const BASE = `${import.meta.env?.BASE_URL ?? "/"}pets/`;
const loader = new GLTFLoader();
const cache = new Map<string, Promise<{ scene: Object3D; animations: AnimationClip[] }>>();

function load(kind: string) {
  let model = cache.get(kind);
  if (!model) cache.set(kind, (model = loader.loadAsync(`${BASE}${kind}.glb`)));
  return model;
}

/** The clip a mood plays, by name, or undefined when the model has neither it nor a stand-in. */
export function clipFor(family: Kind["family"], mood: PetMood, has: string[]) {
  const [name, pace] = FAMILIES[family].clips[mood];
  const found = has.includes(name) ? name : INSTEAD[name];
  return found && has.includes(found) ? { name: found, pace } : undefined;
}

/** Builds the 3D body for a pet look. It is empty until its model has loaded. */
export function buildPet(look: PetLook): PetBody {
  const kind = kindOf(look);
  const family = FAMILIES[kind.family];
  const root = new Group();
  const own: { dispose(): void }[] = [];
  let play: ((frame: PetFrame) => void) | null = null;
  root.scale.setScalar(family.scale * (0.75 + (look.size ?? 0.5) * 0.5));

  const ready = load(kind.id)
    .then(({ scene, animations }) => {
      const model = clone(scene);
      own.push(...dress(model, look));
      root.add(model);
      play = player(model, animations, kind.family);
    })
    .catch(() => undefined); // No model (offline, tests): the pet just stays unseen.

  return {
    root,
    speed: family.speed,
    runSpeed: family.runSpeed,
    ready,
    animate: (frame) => play?.(frame),
    dispose: () => own.forEach((o) => o.dispose()),
  };
}

/** Shadows on, and the coat painted in. Returns what this pet alone owns. */
function dress(model: Object3D, look: PetLook) {
  const { fur } = kindOf(look);
  const { tone } = coatOf(look);
  const own: { dispose(): void }[] = [];
  model.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    const shared = mesh.material as MeshStandardMaterial;
    if (!fur || !tone || !shared.map) return;
    const mat = shared.clone();
    mat.map = coatTexture(shared.map, fur, tone);
    mesh.material = mat;
    own.push(mat, mat.map);
  });
  return own;
}

/** Plays the animation for the current mood, fading from the last one. */
function player(model: Object3D, clips: AnimationClip[], family: Kind["family"]) {
  const mixer = new AnimationMixer(model);
  const names = clips.map((c) => c.name);
  let current: AnimationAction | null = null;
  let shown: PetMood | null = null;

  function change(mood: PetMood) {
    shown = mood;
    const pick = clipFor(family, mood, names);
    if (!pick) return;
    const next = mixer.clipAction(clips[names.indexOf(pick.name)]);
    next.setLoop(LoopRepeat, Infinity).setEffectiveTimeScale(pick.pace);
    if (next === current) return;
    next.reset().play();
    if (current) next.crossFadeFrom(current, FADE, false);
    current = next;
  }

  return ({ t, dt, mood }: PetFrame) => {
    if (mood !== shown) change(mood);
    mixer.update(dt);
    // Cube animals have no sleeping animation: they settle down and breathe.
    const asleep = family === "cube" && mood === "sleep";
    const squash = asleep ? 0.8 + Math.sin(t * 1.8) * 0.03 : 1;
    model.scale.y += (squash - model.scale.y) * Math.min(1, dt * 6);
  };
}

export type { PetBody, PetFrame, PetMood } from "./types";
