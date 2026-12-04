import { Group } from "three";
import { Character } from "./character";
import type { AvatarLook } from "./avatar/look";
import { Pet } from "./pet";
import type { PetLook } from "./pets/look";
import type { Room } from "./room";

/** The character and its pets, who live together in a room. Used by the hub and the companion. */
export class Crew {
  readonly group = new Group();
  readonly character = new Character();
  pets: Pet[] = [];
  private room: Room | null = null;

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
  }
}
