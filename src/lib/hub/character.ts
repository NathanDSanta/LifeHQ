import {
  AnimationMixer,
  Box3,
  CapsuleGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  type AnimationClip,
  type Object3D,
} from "three";
import { distance, resolveMove, stepTowards, type Box2, type Vec2 } from "./movement";

const SPEED = 2.2; // metres per second

/**
 * The player character. A capsule by default; a Blender model (.glb) can
 * replace it, and its "Idle", "Walk" and "Sit" animations are used if present.
 */
export class Character {
  readonly root = new Group();
  pos: Vec2 = { x: 0, z: 1 };
  target: Vec2 | null = null;
  seat: Object3D | null = null;
  private body: Object3D;
  private material = new MeshStandardMaterial({ color: "#ffb347", roughness: 0.45 });
  private mixer: AnimationMixer | null = null;
  private clips: AnimationClip[] = [];
  private playing = "";

  constructor() {
    this.body = this.makeCapsule();
    this.root.add(this.body);
  }

  setColor(color: string) {
    this.material.color.set(color);
  }

  /** Swaps the capsule for a model made in Blender. */
  useModel(model: Object3D, clips: AnimationClip[]) {
    this.root.remove(this.body);
    model.traverse((o) => (o.castShadow = true));
    this.body = model;
    this.root.add(model);
    this.clips = clips;
    this.mixer = clips.length ? new AnimationMixer(model) : null;
  }

  get walking() {
    return this.target !== null;
  }

  walkTo(target: Vec2) {
    this.stand();
    this.target = target;
  }

  sitOn(seat: Object3D) {
    const box = new Box3().setFromObject(seat);
    this.target = null;
    this.seat = seat;
    this.pos = { x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2 };
    this.root.position.set(this.pos.x, Math.min(box.max.y, 0.55) - 0.05, this.pos.z);
    this.root.rotation.y = Math.PI / 4; // face the camera
  }

  stand() {
    if (!this.seat) return;
    this.seat = null;
    this.root.position.y = 0;
  }

  update(dt: number, time: number, floor: Box2, solids: Box2[]) {
    if (this.target && !this.seat) this.walk(dt, floor, solids);
    const bob = this.walking
      ? Math.abs(Math.sin(time * 0.012)) * 0.06
      : Math.sin(time * 0.002) * 0.015;
    if (!this.seat) this.root.position.set(this.pos.x, bob, this.pos.z);
    this.animate(dt);
  }

  private walk(dt: number, floor: Box2, solids: Box2[]) {
    const target = this.target!;
    const next = resolveMove(this.pos, stepTowards(this.pos, target, SPEED * dt), floor, solids);
    const moved = distance(next, this.pos);
    if (moved > 0.0001) this.root.rotation.y = Math.atan2(next.x - this.pos.x, next.z - this.pos.z);
    this.pos = next;
    if (distance(next, target) < 0.05 || moved < 0.0001) this.target = null;
  }

  private animate(dt: number) {
    if (!this.mixer) return;
    const wanted = this.seat ? "sit" : this.walking ? "walk" : "idle";
    if (wanted !== this.playing) {
      const clip = this.clips.find((c) => c.name.toLowerCase().includes(wanted));
      this.mixer.stopAllAction();
      if (clip) this.mixer.clipAction(clip).play();
      this.playing = wanted;
    }
    this.mixer.update(dt);
  }

  private makeCapsule(): Object3D {
    const group = new Group();
    const capsule = new Mesh(new CapsuleGeometry(0.28, 0.7, 8, 20), this.material);
    capsule.position.y = 0.63;
    capsule.castShadow = true;
    const eyeMat = new MeshStandardMaterial({ color: "#1d1d2b" });
    for (const side of [-1, 1]) {
      const eye = new Mesh(new SphereGeometry(0.045, 12, 8), eyeMat);
      eye.position.set(side * 0.1, 0.95, 0.25);
      group.add(eye);
    }
    group.add(capsule);
    return group;
  }
}
