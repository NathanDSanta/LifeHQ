import { Box3, Mesh, MeshStandardMaterial, type Object3D } from "three";
import type { Box2 } from "./movement";
import { findFloor, findInteractables, findSolids, type Interactable } from "./tags";
import type { BuiltRoom } from "./rooms";

const BODY_RADIUS = 0.3;

/** A loaded room plus what the game needs to know about it. */
export class Room {
  readonly floor: Box2;
  readonly solids: Box2[];
  readonly interactables: Interactable[];
  private glows: { material: MeshStandardMaterial; base: number }[] = [];
  private speakers: { object: Object3D; base: number }[] = [];

  constructor(readonly built: BuiltRoom) {
    const root = built.root;
    root.updateMatrixWorld(true);
    this.interactables = findInteractables(root);
    this.floor = shrink(toBox2(findFloor(root) ?? root), BODY_RADIUS);
    this.solids = findSolids(root).map((o) => grow2(toBox2(o), BODY_RADIUS));
    this.collectMusicParts();
  }

  boxOf(object: Object3D): Box2 {
    return toBox2(object);
  }

  /** Makes music furniture bounce and glow while something is playing. */
  pulse(level: number) {
    for (const s of this.speakers) s.object.scale.setScalar(s.base * (1 + level * 0.05));
    for (const g of this.glows) g.material.emissiveIntensity = g.base * (1 + level * 1.5);
  }

  update(time: number) {
    this.built.update?.(time);
  }

  private collectMusicParts() {
    for (const i of this.interactables.filter((i) => i.action === "music")) {
      this.speakers.push({ object: i.object, base: i.object.scale.x });
      i.object.traverse((o) => {
        const m = (o as Mesh).material as MeshStandardMaterial | undefined;
        if (m?.emissiveIntensity) this.glows.push({ material: m, base: m.emissiveIntensity });
      });
    }
  }
}

function toBox2(object: Object3D): Box2 {
  const b = new Box3().setFromObject(object);
  return { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z };
}

function shrink(b: Box2, by: number): Box2 {
  return grow2(b, -by);
}

function grow2(b: Box2, by: number): Box2 {
  return { minX: b.minX - by, maxX: b.maxX + by, minZ: b.minZ - by, maxZ: b.maxZ + by };
}
