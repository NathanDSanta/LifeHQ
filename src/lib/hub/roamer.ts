import type { Character } from "./character";
import { approachPoint } from "./movement";
import type { Room } from "./room";

/** Moves the character on its own: wander, pause, sometimes visit a piece of furniture. */
export class Roamer {
  private wait = 1;

  reset() {
    this.wait = 1;
  }

  update(dt: number, character: Character, room: Room) {
    if (character.walking || character.seat) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 2 + Math.random() * 4;
    character.walkTo(this.pickSpot(character, room));
  }

  private pickSpot(character: Character, room: Room) {
    const items = room.interactables;
    if (items.length && Math.random() < 0.35) {
      const item = items[Math.floor(Math.random() * items.length)];
      return approachPoint(character.pos, room.boxOf(item.object), 0.5);
    }
    const f = room.floor;
    return {
      x: f.minX + Math.random() * (f.maxX - f.minX),
      z: f.minZ + Math.random() * (f.maxZ - f.minZ),
    };
  }
}
