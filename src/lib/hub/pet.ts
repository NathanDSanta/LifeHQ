import {
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  ConeGeometry,
  type Object3D,
} from "three";
import { distance, freeSpotNear, resolveMove, stepTowards, type Box2, type Vec2 } from "./movement";

/** A small pet that follows the character around. A Blender model can replace it. */
export class Pet {
  readonly root = new Group();
  pos: Vec2 = { x: 1, z: 2 };
  private hop = 0;

  constructor(color = "#9ad1ff") {
    this.root.add(makeBlob(color));
  }

  useModel(model: Object3D) {
    this.root.clear();
    model.traverse((o) => (o.castShadow = true));
    this.root.add(model);
  }

  /** Puts the pet on a free spot next to its owner, never inside furniture. */
  placeNear(owner: Vec2, floor: Box2, solids: Box2[]) {
    this.pos = freeSpotNear(owner, floor, solids);
  }

  /** Stays about a metre from its owner, hopping while it moves, and walks around furniture. */
  update(dt: number, time: number, owner: Vec2, floor: Box2, solids: Box2[]) {
    const goal = { x: owner.x + 0.8, z: owner.z + 0.6 };
    const moving = distance(this.pos, goal) > 0.4;
    if (moving) {
      const next = resolveMove(this.pos, stepTowards(this.pos, goal, 2.4 * dt), floor, solids);
      this.root.rotation.y = Math.atan2(next.x - this.pos.x, next.z - this.pos.z);
      this.pos = next;
    }
    this.hop = moving ? Math.abs(Math.sin(time * 0.015)) * 0.18 : Math.sin(time * 0.003) * 0.02;
    this.root.position.set(this.pos.x, this.hop, this.pos.z);
  }
}

function makeBlob(color: string): Group {
  const blob = new Group();
  const skin = new MeshStandardMaterial({ color, roughness: 0.5 });
  const body = new Mesh(new SphereGeometry(0.22, 20, 14), skin);
  body.scale.set(1, 0.85, 1);
  body.position.y = 0.2;
  body.castShadow = true;
  const dark = new MeshStandardMaterial({ color: "#1d1d2b" });
  for (const side of [-1, 1]) {
    const ear = new Mesh(new ConeGeometry(0.07, 0.16, 10), skin);
    ear.position.set(side * 0.11, 0.42, 0);
    const eye = new Mesh(new SphereGeometry(0.03, 10, 8), dark);
    eye.position.set(side * 0.08, 0.25, 0.19);
    blob.add(ear, eye);
  }
  blob.add(body);
  return blob;
}
