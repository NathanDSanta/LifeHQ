import { Group, type Mesh } from "three";
import { Character } from "./character";
import type { AvatarLook } from "./avatar/look";
import { Pet } from "./pet";
import type { PetLook } from "./pets/look";
import type { Room } from "./room";
import { makeBlob } from "./render/blob";

/** The character and its pets, who live together in a room. Used by the hub and the companion. */
export class Crew {
  readonly group = new Group();
  readonly character = new Character();
  pets: Pet[] = [];
  private room: Room | null = null;
  /** Soft shadows under feet, used when the sun casts none (Light quality). */
  private blobs: Mesh[] = [];

  constructor() {
    this.group.add(this.character.root);
  }

  setLook(look: AvatarLook) {
    this.character.setLook(look);
  }

  /** Replaces the pets with these. */
  setPets(looks: PetLook[]) {
    for (const pet of this.pets) {
      this.group.remove(pet.root);
      pet.dispose();
    }
    this.pets = looks.map((look, i) => new Pet(look, i));
    for (const pet of this.pets) {
      this.group.add(pet.root);
      if (this.room) pet.placeNear(this.character.pos, this.room.floor, this.room.solids);
    }
    if (this.blobs.length) this.setBlobShadows(true);
  }

  /** Swaps sun shadows for blob shadows under the character and pets, or back. */
  setBlobShadows(on: boolean) {
    for (const blob of this.blobs) this.group.remove(blob);
    this.blobs = on ? [makeBlob(0.32), ...this.pets.map(() => makeBlob(0.2))] : [];
    for (const blob of this.blobs) this.group.add(blob);
  }

  /** Is anyone doing something you can see (more than breathing)? */
  get moving() {
    return this.character.busy || this.pets.some((p) => p.moving);
  }

  /** Moves everyone into a new room. */
  enter(room: Room) {
    this.room = room;
    const c = this.character;
    c.stand();
    c.target = null;
    c.pos = { x: -0.5, z: 0.3 };
    c.root.rotation.y = Math.PI / 4; // face the camera
    for (const pet of this.pets) pet.placeNear(c.pos, room.floor, room.solids);
  }

  update(dt: number, now: number, music = 0) {
    const room = this.room;
    if (!room) return;
    const c = this.character;
    c.update(dt, now, room.floor, room.solids, music);
    const owner = { pos: c.pos, activity: c.activity, facing: c.root.rotation.y };
    for (const pet of this.pets) pet.update(dt, now, owner, room.floor, room.solids);
    this.placeBlobs();
  }

  private placeBlobs() {
    if (!this.blobs.length) return;
    const feet = [this.character.root.position, ...this.pets.map((p) => p.root.position)];
    this.blobs.forEach((blob, i) => {
      const at = feet[i];
      if (at) blob.position.set(at.x, 0.012, at.z);
    });
  }
}
