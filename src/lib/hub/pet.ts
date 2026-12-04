import { Group, type Object3D } from "three";
import type { Activity } from "./avatar/pose";
import { distance, freeSpotNear, resolveMove, stepTowards, type Box2, type Vec2 } from "./movement";
import { buildPet, type PetBody, type PetMood } from "./pets";
import { DEFAULT_PETS, type PetLook } from "./pets/look";
import { disposeTree } from "./shapes";

/** Where each pet likes to be, relative to its owner, so several pets don't pile up. */
const SLOTS: Vec2[] = [
  { x: 0.8, z: 0.6 },
  { x: -0.75, z: 0.7 },
  { x: 0.75, z: -0.65 },
  { x: -0.7, z: -0.7 },
];

export interface Owner {
  pos: Vec2;
  activity: Activity;
  /** Which way the owner faces (rotation about y), used to come and play in front of them. */
  facing?: number;
}

/** What a pet does once it has caught up with its owner. */
export function restMood(restFor: number, owner: Activity): PetMood {
  if (owner === "dance" || owner === "wave" || owner === "play") return "happy";
  if (owner === "lie" && restFor > 2) return "sleep";
  if (restFor > 25) return "sleep";
  if (owner === "sit" && restFor > 3) return "sit";
  if (restFor > 6) return "sit";
  return "idle";
}

/** A pet that follows the character around. A Blender model can replace the built-in body. */
export class Pet {
  readonly root = new Group();
  pos: Vec2 = { x: 1, z: 2 };
  mood: PetMood = "idle";
  private body: PetBody | null = null;
  private model: Object3D | null = null;
  private restFor = 0;

  constructor(
    look: PetLook = DEFAULT_PETS[0],
    readonly slot = 0,
  ) {
    this.setLook(look);
  }

  setLook(look: PetLook) {
    this.clear();
    this.body = buildPet(look);
    this.root.add(this.body.root);
  }

  useModel(model: Object3D) {
    this.clear();
    model.traverse((o) => (o.castShadow = true));
    this.model = model;
    this.root.add(model);
  }

  private clear() {
    for (const child of [...this.root.children]) {
      this.root.remove(child);
      if (child !== this.model) disposeTree(child);
    }
    this.body = null;
    this.model = null;
  }

  dispose() {
    this.clear();
  }

  /** Puts the pet on a free spot next to its owner, never inside furniture. */
  placeNear(owner: Vec2, floor: Box2, solids: Box2[]) {
    const slot = SLOTS[this.slot % SLOTS.length];
    // freeSpotNear tries (+0.8, +0.6) first, so this lands on the pet's own slot when it is free.
    this.pos = freeSpotNear(
      { x: owner.x + slot.x - 0.8, z: owner.z + slot.z - 0.6 },
      floor,
      solids,
    );
  }

  /** Follows its owner around furniture, then sits, plays or naps depending on what the owner does. */
  update(dt: number, time: number, owner: Owner, floor: Box2, solids: Box2[]) {
    const goal = this.goalNear(owner);
    const speed = this.body?.speed ?? 2.4;
    const chasing = distance(this.pos, goal) > (this.mood === "walk" ? 0.12 : 0.5);
    const moved = chasing ? this.walk(goal, speed * dt, floor, solids, dt) : false;
    // Stuck behind furniture when called to play: hop over to the owner.
    if (chasing && !moved && owner.activity === "play")
      this.pos = freeSpotNear(goal, floor, solids);
    if (moved) {
      this.mood = "walk";
      this.restFor = 0;
    } else {
      this.restFor += dt;
      this.mood = restMood(this.restFor, owner.activity);
      if (this.mood !== "sleep") this.face(owner.pos, dt * 2);
    }
    this.root.position.set(this.pos.x, 0, this.pos.z);
    this.body?.animate({ t: time / 1000, dt, mood: this.mood });
    if (this.model) this.hop(time, moved);
  }

  /** Its own spot beside the owner, or right in front of them when they want to play. */
  private goalNear(owner: Owner): Vec2 {
    if (owner.activity === "play" && owner.facing !== undefined) {
      const side = (this.slot - 0.5) * 0.35;
      const f = owner.facing;
      return {
        x: owner.pos.x + Math.sin(f) * 0.75 + Math.cos(f) * side,
        z: owner.pos.z + Math.cos(f) * 0.75 - Math.sin(f) * side,
      };
    }
    const slot = SLOTS[this.slot % SLOTS.length];
    return { x: owner.pos.x + slot.x, z: owner.pos.z + slot.z };
  }

  private walk(goal: Vec2, step: number, floor: Box2, solids: Box2[], dt: number) {
    const next = resolveMove(this.pos, stepTowards(this.pos, goal, step), floor, solids);
    if (distance(next, this.pos) < step * 0.2) return false; // stuck against furniture
    this.turn(Math.atan2(next.x - this.pos.x, next.z - this.pos.z), dt * 12);
    this.pos = next;
    return true;
  }

  private face(target: Vec2, k: number) {
    if (distance(target, this.pos) < 0.05) return;
    this.turn(Math.atan2(target.x - this.pos.x, target.z - this.pos.z), k);
  }

  private turn(angle: number, k: number) {
    const current = this.root.rotation.y;
    const diff = Math.atan2(Math.sin(angle - current), Math.cos(angle - current));
    this.root.rotation.y = current + diff * Math.min(1, k);
  }

  /** Blender pets have no rig we know about, so they just hop while moving. */
  private hop(time: number, moving: boolean) {
    const y = moving ? Math.abs(Math.sin(time * 0.015)) * 0.18 : Math.sin(time * 0.003) * 0.02;
    this.root.position.y = y;
  }
}
