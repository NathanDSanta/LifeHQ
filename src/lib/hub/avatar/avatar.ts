import {
  AnimationMixer,
  BoxGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  Skeleton,
  Vector3,
  type AnimationAction,
  type AnimationClip,
  type Bone,
  type Material,
  type Object3D,
  type SkinnedMesh,
} from "three";
import {
  findVariant,
  kitTexture,
  loadCatalog,
  loadClips,
  loadModel,
  texturesLoaded,
  type Catalog,
} from "./kit";
import { FACE_PARTS, SLOTS, type AvatarLook, type FacePart, type Slot } from "./look";
import { SEATED, type Activity, type PoseInput } from "./pose";
import { applyBust } from "./bust";
import { Face, type Expression } from "./face";
import { relax } from "./relax";

/** Which kit animation plays for each activity. */
export const CLIP_FOR: Record<Activity, string> = {
  idle: "idle",
  walk: "walk",
  sit: "sit",
  lie: "lie",
  read: "read",
  play: "play",
  wave: "cheer",
  dance: "dance",
  stretch: "fold",
  look: "look",
};

/** The face each activity puts on, unless an expression is picked on purpose. */
const MOOD: Partial<Record<Activity, Expression>> = {
  lie: "sleepy",
  wave: "happy",
  play: "happy",
  dance: "laugh",
  stretch: "sleepy",
};

/** Walking speed until the animation has been measured, in metres per second. */
const DEFAULT_WALK = 0.86;
/** The walk animation plays this much faster than it was made: a brisk walk for a small room. */
const WALK_PACE = 1.5;
/** How high the hip joint sits above the character's origin when seated or lying, in metres. */
const SEATED_HIPS = 0.12;
const LYING_HIPS = 0.14;
const BONE = {
  head: "Avatar_Head",
  chest: "Avatar_Spine2",
  hips: "Avatar_Hips",
  knees: "Avatar_LeftLeg",
  feet: "Avatar_LeftFoot",
} as const;
type Part = keyof typeof BONE;

/** Where the body sits for each seated pose, measured from the animation once it loads. */
interface Stance {
  offset: Vector3;
  turn: number;
}

/**
 * The built-in character: a rigged body from the character kit, dressed with
 * kit clothes and hair on the same skeleton, animated with kit animations.
 * Loading is asynchronous; until it is done the avatar is empty.
 */
export class Avatar {
  readonly root = new Group();
  /** Resolves when the current look has finished loading. */
  ready: Promise<void> = Promise.resolve();
  private stance = new Group();
  private model: Object3D | null = null;
  private bones = new Map<string, Bone>();
  private materials: Material[] = [];
  private mixer: AnimationMixer | null = null;
  private actions = new Map<string, AnimationAction>();
  private playing: AnimationAction | null = null;
  private stances = new Map<string, Stance>();
  private book: Group | null = null;
  private wantBook = false;
  private version = 0;
  private activity: Activity = "idle";
  /** Metres per second the walk animation covers; walk at this speed and the feet stay put. */
  walkSpeed = DEFAULT_WALK;
  private face: Face | null = null;
  private settled = 1;
  private expression: Expression | null = null;

  constructor(look: AvatarLook) {
    this.root.add(this.stance);
    this.setLook(look);
  }

  /** Dresses the character again. The old look stays until the new one has loaded. */
  setLook(look: AvatarLook) {
    const version = ++this.version;
    this.root.scale.setScalar(0.94 + look.height * 0.12);
    this.ready = this.assemble(look, version).catch((err) => {
      console.error("Could not load the character", err);
    });
  }

  private async assemble(look: AvatarLook, version: number) {
    const kit = await loadCatalog();
    const body = kit.bodies[look.body];
    const worn = wornStyles(kit, look);
    const [model, clips, ...parts] = await Promise.all([
      loadModel(body.glb),
      loadClips(body.anims),
      ...worn.map((w) => loadModel(w.style.glb[look.body])),
    ]);
    if (version !== this.version) return;
    const pictures = [
      ...body.materials.map((m) => m.tex),
      ...worn.flatMap((w) => w.variant.tex[look.body]),
      ...FACE_PARTS.map((part) => facePicture(kit, look, part)),
    ].filter((p): p is string => !!p);
    await texturesLoaded(pictures);
    if (version !== this.version) return;
    this.clear();
    this.model = model;
    this.collectBones(model);
    const materials = new Map<Material, Material>();
    dress(
      model,
      body.materials.map((m) => m.name),
      body.materials.map((m) => m.tex),
      look,
      null,
      materials,
    );
    const regions = bodyRegions(model);
    worn.forEach((w, i) => {
      dress(
        parts[i],
        w.style.materials[look.body],
        w.variant.tex[look.body],
        look,
        w.slot,
        materials,
      );
      this.attach(parts[i], model);
    });
    this.materials = [...materials.values()];
    const chest = this.bones.get(BONE.chest);
    if (chest && look.body === "female") applyBust(model, chest, (look.bust - 0.5) * 2);
    setupFace(model, kit, look);
    this.face = new Face(model);
    hideCovered(
      regions,
      worn.flatMap((w) => w.style.hides),
    );
    this.shape(model, look);
    model.traverse((o) => {
      o.castShadow = true;
      o.frustumCulled = false;
    });
    this.stance.add(model);
    this.animate(model, clips);
    this.holdBook(this.wantBook);
  }

  private collectBones(model: Object3D) {
    this.bones.clear();
    model.traverse((o) => {
      if ((o as Bone).isBone) this.bones.set(o.name, o as Bone);
    });
  }

  /** Moves a part's meshes onto the body's skeleton. Extra bones (hair strands) hang off the body's bones. */
  private attach(part: Object3D, body: Object3D) {
    const meshes: SkinnedMesh[] = [];
    part.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh) meshes.push(o as SkinnedMesh);
    });
    const armature = this.bones.get(BONE.hips)?.parent ?? body;
    for (const mesh of meshes) {
      const bones = mesh.skeleton.bones.map((b) => this.bones.get(b.name) ?? this.adopt(b));
      mesh.bind(new Skeleton(bones, mesh.skeleton.boneInverses), mesh.bindMatrix);
      armature.add(mesh);
    }
  }

  private adopt(bone: Bone): Bone {
    const parent = bone.parent ? this.bones.get(bone.parent.name) : undefined;
    if (parent && bone.parent !== parent) parent.add(bone);
    this.bones.set(bone.name, bone);
    return bone;
  }

  /**
   * Body proportions. Widths scale the spine bones; lengths move a joint further
   * from its parent, which stretches the limb between them. Height scales the
   * whole character (in setLook). Longer legs lift the body so the feet stay on the floor.
   */
  private shape(model: Object3D, look: AvatarLook) {
    const footBefore = this.footHeight(model);
    const build = 0.92 + look.build * 0.2;
    const waist = 0.85 + look.waist * 0.3;
    this.scaleBone("Avatar_Spine", build * waist, 1, build * waist);
    this.scaleBone("Avatar_Spine1", 1 / waist, 1, 1 / waist);
    this.scaleBone("Avatar_Spine2", 1 / build, 1, 1 / build);
    this.bones.get(BONE.head)?.scale.setScalar(0.9 + look.headSize * 0.2);
    const legs = 0.88 + look.legs * 0.24;
    const arms = 0.88 + look.arms * 0.24;
    for (const side of ["Left", "Right"]) {
      this.stretch(`Avatar_${side}Leg`, legs);
      this.stretch(`Avatar_${side}Foot`, legs);
      this.stretch(`Avatar_${side}ForeArm`, arms);
      this.stretch(`Avatar_${side}Hand`, arms);
      this.stretch(`Avatar_${side}Arm`, 0.8 + look.shoulders * 0.4);
      this.stretch(`Avatar_${side}UpLeg`, 0.8 + look.hips * 0.4);
    }
    this.stretch(BONE.head, 0.8 + look.neck * 0.4);
    model.position.y += footBefore - this.footHeight(model);
  }

  private scaleBone(name: string, x: number, y: number, z: number) {
    this.bones.get(name)?.scale.set(x, y, z);
  }

  /** Moves a joint along the bone it hangs from, so that bone gets longer or shorter. */
  private stretch(name: string, by: number) {
    const bone = this.bones.get(name);
    if (!bone) return;
    bone.userData.rest ??= bone.position.clone();
    bone.position.copy(bone.userData.rest).multiplyScalar(by);
  }

  private footHeight(model: Object3D): number {
    model.updateMatrixWorld(true);
    const foot = this.bones.get(BONE.feet);
    return foot ? foot.getWorldPosition(new Vector3()).y : 0;
  }

  private animate(model: Object3D, clips: AnimationClip[]) {
    this.mixer = new AnimationMixer(model);
    this.actions = new Map(clips.map((c) => [c.name, this.mixer!.clipAction(c)]));
    this.measureStances(model);
    this.walkSpeed = this.measureWalk(model) * this.root.scale.y * WALK_PACE;
    this.actions.get(CLIP_FOR.walk)?.setEffectiveTimeScale(WALK_PACE);
    this.playing = null;
    this.play(this.activity, 0);
  }

  /**
   * How fast the walk animation really moves, in metres per second: the speed
   * at which a foot slides back under the body while it is on the ground.
   * Walking at this speed keeps the feet from sliding on the floor.
   */
  private measureWalk(model: Object3D): number {
    const foot = this.bones.get(BONE.feet);
    const action = this.actions.get(CLIP_FOR.walk);
    if (!foot || !action || !this.mixer) return DEFAULT_WALK;
    const steps = 48;
    const length = action.getClip().duration;
    action.reset().play();
    const spots: Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      this.mixer.setTime((i / steps) * length);
      model.updateMatrixWorld(true);
      spots.push(model.worldToLocal(foot.getWorldPosition(new Vector3())));
    }
    action.stop();
    this.mixer.setTime(0);
    return groundSpeed(spots, length / steps) || DEFAULT_WALK;
  }

  /** Finds where the hips end up in each seated pose, so the body can be placed on the seat. */
  private measureStances(model: Object3D) {
    const hips = this.bones.get(BONE.hips);
    const head = this.bones.get(BONE.head);
    if (!hips || !head || !this.mixer) return;
    for (const activity of [...SEATED, "lie"] as Activity[]) {
      const action = this.actions.get(CLIP_FOR[activity]);
      if (!action) continue;
      action.reset().play();
      this.mixer.setTime(0);
      model.updateMatrixWorld(true);
      const local = (b: Bone) => model.worldToLocal(b.getWorldPosition(new Vector3()));
      const h = local(hips).add(model.position);
      const toHead = local(head).sub(h);
      const lying = activity === "lie";
      // Lying: turn so the head points to -z, like the sofa and bed expect.
      const turn = lying ? Math.atan2(-toHead.x, -toHead.z) : 0;
      const centre = h.clone().applyAxisAngle(new Vector3(0, 1, 0), turn);
      const offset = new Vector3(-centre.x, (lying ? LYING_HIPS : SEATED_HIPS) - h.y, -centre.z);
      if (!lying) offset.z -= 0.08; // sit back into the seat
      this.stances.set(activity, { offset, turn });
      action.stop();
    }
    this.mixer.setTime(0);
  }

  private play(activity: Activity, fade = 0.3) {
    const next = this.actions.get(CLIP_FOR[activity]) ?? this.actions.get("idle");
    if (!next || next === this.playing) return;
    next.reset().play();
    if (this.playing) next.crossFadeFrom(this.playing, fade, false);
    this.playing = next;
  }

  /** Shows or hides an open book held in front of the chest, for reading. */
  holdBook(show: boolean) {
    this.wantBook = show;
    const chest = this.bones.get(BONE.chest);
    if (show && !this.book && chest) {
      this.book = openBook();
      // Bones are in centimetres (the kit's armature is scaled by 0.01).
      this.book.scale.setScalar(100);
      this.book.position.set(0, 12, 26);
      this.book.rotation.x = 0.6;
      chest.add(this.book);
    }
    if (this.book) this.book.visible = show;
  }

  update(dt: number, input: PoseInput, speed: number) {
    void speed;
    if (input.activity !== this.activity) {
      this.activity = input.activity;
      this.settled = 0;
      this.play(input.activity);
    }
    this.mixer?.update(dt);
    this.place(dt);
    // Ease the resting touches in, so sitting down doesn't snap.
    this.settled = Math.min(1, this.settled + dt * 3);
    relax(this.activity, this.bones, this.root, input.t, this.settled);
    this.face?.set(this.expression ?? MOOD[this.activity] ?? "neutral");
    this.face?.update(dt);
  }

  /** Holds an expression on the face; null goes back to the one that fits the activity. */
  setExpression(expression: Expression | null) {
    this.expression = expression;
  }

  /** Slides the body onto the seat or bed for seated poses, and back for standing. */
  private place(dt: number) {
    const stance = this.stances.get(this.activity);
    const target = stance?.offset ?? new Vector3();
    const k = Math.min(1, dt * 10);
    this.stance.position.lerp(target, k);
    this.stance.rotation.y += ((stance?.turn ?? 0) - this.stance.rotation.y) * k;
  }

  /** Where a part of the body is in the world, e.g. to aim a camera at the face. */
  partPosition(part: Part): Vector3 {
    this.root.updateMatrixWorld(true);
    const bone = this.bones.get(BONE[part]);
    const origin = this.root.getWorldPosition(new Vector3());
    const scale = this.root.scale.y;
    if (!bone) return origin.add(new Vector3(0, FALLBACK_HEIGHT[part] * scale, 0));
    const p = bone.getWorldPosition(new Vector3());
    if (part === "head") p.y += 0.1 * scale;
    if (part === "knees" || part === "feet") p.x = origin.x;
    return p;
  }

  private clear() {
    if (!this.model) return;
    this.mixer?.stopAllAction();
    this.face?.dispose();
    this.face = null;
    this.stance.remove(this.model);
    for (const m of this.materials) m.dispose();
    this.book?.traverse((o) => (o as Mesh).geometry?.dispose());
    this.book = null;
    this.model = null;
    this.materials = [];
    this.bones.clear();
  }

  dispose() {
    this.version++;
    this.clear();
  }
}

const FALLBACK_HEIGHT: Record<Part, number> = {
  head: 1.6,
  chest: 1.3,
  hips: 0.95,
  knees: 0.5,
  feet: 0.08,
};

/** The average backwards speed of a foot while it is near its lowest, from samples `dt` apart. */
export function groundSpeed(spots: Vector3[], dt: number): number {
  const low = Math.min(...spots.map((p) => p.y));
  const high = Math.max(...spots.map((p) => p.y));
  const onGround = low + (high - low) * 0.15;
  let total = 0;
  let count = 0;
  for (let i = 1; i < spots.length; i++) {
    if (spots[i].y > onGround || spots[i - 1].y > onGround) continue;
    total += Math.hypot(spots[i].x - spots[i - 1].x, spots[i].z - spots[i - 1].z) / dt;
    count++;
  }
  return count ? total / count : 0;
}

/**
 * The styles and variants the look wears, in slot order, skipping unknown ids
 * and anything another garment takes over (hair under a hat, trousers under a suit).
 */
export function wornStyles(kit: Catalog, look: AvatarLook) {
  const out: {
    slot: Slot;
    style: Catalog["slots"][Slot][number];
    variant: Catalog["slots"][Slot][number]["variants"][number];
  }[] = [];
  for (const slot of SLOTS) {
    const found = findVariant(kit.slots[slot] ?? [], look.outfit[slot]);
    if (found) out.push({ slot, ...found });
  }
  const replaced = out.flatMap((w) => w.style.replaces ?? []);
  return out.filter((w) => !replaced.includes(w.slot));
}

const HAIRY: readonly (Slot | null)[] = ["hair", "beard"];

/** Gives each material its own copy with the right texture and tint. */
function dress(
  model: Object3D,
  names: string[],
  tex: (string | null)[],
  look: AvatarLook,
  slot: Slot | null,
  done: Map<Material, Material>,
) {
  model.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const swap = (m: Material) => {
      let copy = done.get(m);
      if (copy) return copy;
      const mat = m.clone() as MeshStandardMaterial;
      const index = names.indexOf(m.name);
      const file = index >= 0 ? tex[index] : null;
      if (file) mat.map = kitTexture(file);
      mat.roughness = 0.85;
      mat.metalness = 0;
      if (/skin/i.test(m.name)) mat.color = new Color(look.skin);
      else if (HAIRY.includes(slot) && !/acc/i.test(m.name)) mat.color = new Color(look.hairColor);
      copy = mat;
      done.set(m, copy);
      return copy;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
}

/** Puts the chosen eyes, eyebrows and mouth pictures on the face, tinted. */
function setupFace(model: Object3D, kit: Catalog, look: AvatarLook) {
  const picture = (part: FacePart) => facePicture(kit, look, part);
  model.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || !/Mask_/.test(mesh.name)) return;
    const mat = mesh.material as MeshStandardMaterial;
    mat.transparent = true;
    mat.depthWrite = false;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mesh.renderOrder = 2;
    if (/Eyebrows/.test(mesh.name)) {
      mat.map = kitTexture(picture("brows"));
      mat.color = new Color(look.hairColor).multiplyScalar(1.4);
    } else if (/Eyes/.test(mesh.name)) {
      mat.map = kitTexture(picture("eyes"));
      tintIris(mat, look.eyeColor);
    } else if (/Mouth/.test(mesh.name)) {
      mat.map = kitTexture(picture("mouth"));
      mat.color = new Color(look.lipColor);
    }
  });
}

/** The picture chosen for a part of the face, or the first one if the id is unknown. */
function facePicture(kit: Catalog, look: AvatarLook, part: FacePart): string {
  return (kit.face[part].find((p) => p.id === look.face[part]) ?? kit.face[part][0]).tex;
}

/** Eye pictures are black and white: colour the dark iris, keep the white and the shine. */
function tintIris(mat: MeshStandardMaterial, eye: string) {
  const color = new Color(eye);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.irisColor = { value: color };
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec3 irisColor;\nvoid main() {")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float light = dot(diffuseColor.rgb, vec3(0.333));
        diffuseColor.rgb = mix(irisColor * (0.55 + light * 1.5), diffuseColor.rgb, smoothstep(0.3, 0.8, light));`,
      );
  };
  mat.customProgramCacheKey = () => "iris";
}

/** Hides body regions under clothes (e.g. "uBody" under a top). */
/** The body's own meshes, one per region (upper body, hands, feet...). Parts can reuse the name. */
function bodyRegions(model: Object3D): Object3D[] {
  const found: Object3D[] = [];
  model.traverse((o) => {
    if ((o as Mesh).isMesh && /BaseMesh/.test(o.name)) found.push(o);
  });
  return found;
}

/** Hides the body regions under clothes, so skin never pokes through. */
function hideCovered(regions: Object3D[], covered: string[]) {
  for (const o of regions) o.visible = !covered.some((r) => o.name.includes(r));
}

/** Two pages and a cover, opened in a shallow V. */
function openBook(): Group {
  const book = new Group();
  const cover = new MeshStandardMaterial({ color: "#b5452f", roughness: 0.7 });
  const paper = new MeshStandardMaterial({ color: "#f6f0e0", roughness: 0.9 });
  for (const s of [-1, 1]) {
    const half = new Group();
    half.rotation.y = s * 0.25;
    const page = new Mesh(new BoxGeometry(0.1, 0.14, 0.012), paper);
    page.position.x = s * 0.05;
    const back = new Mesh(new BoxGeometry(0.105, 0.145, 0.004), cover);
    back.position.set(s * 0.05, 0, -0.008);
    half.add(page, back);
    book.add(half);
  }
  return book;
}
