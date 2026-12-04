import { Crew } from "./crew";
import { buildRoom, type RoomChoice } from "./rooms";
import { Roamer } from "./roamer";
import { Room } from "./room";
import { Stage } from "./stage";

/**
 * The desktop companion: just the room (nothing around it) as a little diorama
 * on a transparent window, with the character and pets living in it on their own.
 */
export class CompanionScene {
  readonly crew = new Crew();
  readonly stage: Stage;
  private room: Room | null = null;
  private roamer = new Roamer();
  private frame = 0;
  private last = performance.now();
  private building = 0;

  constructor(container: HTMLElement) {
    this.stage = new Stage(container);
    this.stage.scene.add(this.crew.group);
    this.frame = requestAnimationFrame(this.loop);
  }

  async setRoom(choice: RoomChoice) {
    const ticket = ++this.building; // ignore rooms that finish loading after a newer one
    const built = await buildRoom(choice);
    if (ticket !== this.building) return;
    built.exterior?.removeFromParent();
    if (this.room) this.stage.scene.remove(this.room.built.root);
    this.room = new Room(built);
    this.stage.scene.add(built.root);
    this.crew.enter(this.room);
    this.stage.fitTo(built.root);
  }

  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.room) {
      this.roamer.update(dt, this.crew.character, this.room);
      this.crew.update(dt, now);
      this.room.update(now);
    }
    this.stage.render();
  };

  resize() {
    if (this.room) this.stage.fitTo(this.room.built.root);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.stage.dispose();
  }
}
