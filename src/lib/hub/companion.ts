import { Crew } from "./crew";
import { buildRoom, type RoomChoice } from "./rooms";
import type { HubGraphics } from "./render/graphics";
import { PRESETS, presetFor } from "./render/quality";
import { RenderScheduler } from "./render/scheduler";
import { Roamer } from "./roamer";
import { Room } from "./room";
import { Stage } from "./stage";

/**
 * The desktop companion: just the room (nothing around it) as a little diorama
 * on a transparent window, with the character and pets living in it on their own.
 * It is never the focused window, so it runs at the mode's lower frame rate and
 * draws only when someone moves.
 */
export class CompanionScene {
  readonly crew = new Crew();
  readonly stage: Stage;
  private scheduler = new RenderScheduler();
  private room: Room | null = null;
  private roamer = new Roamer();
  private frame = 0;
  private building = 0;

  constructor(container: HTMLElement, graphics: HubGraphics) {
    const power = graphics.gpu === "full" ? "high-performance" : "low-power";
    // No post-processing: the browser's own anti-aliasing keeps the transparent edges clean.
    this.stage = new Stage(container, { powerPreference: power });
    this.stage.scene.add(this.crew.group);
    this.setGraphics(graphics);
    this.scheduler.focused = false;
    container.addEventListener("pointermove", this.onInput);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.frame = requestAnimationFrame(this.loop);
  }

  setGraphics(graphics: HubGraphics) {
    const preset = presetFor(graphics.gpu, graphics.quality);
    this.scheduler.mode = graphics.gpu;
    this.stage.applyPreset(preset);
    this.crew.setBlobShadows(PRESETS[preset].shadowMap === 0);
    this.scheduler.invalidate();
  }

  /** Stops drawing while held, e.g. while a game runs. */
  hold(held: boolean) {
    this.scheduler.held = held;
    this.scheduler.invalidate();
  }

  /** Something changed that must be drawn even though nothing moves (a new outfit). */
  invalidate() {
    this.scheduler.invalidate();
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
    this.scheduler.invalidate();
  }

  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    const { tick, dt } = this.scheduler.frame(now);
    if (!tick) return;
    if (this.room) {
      this.roamer.update(dt, this.crew.character, this.room);
      this.crew.update(dt, now);
      this.room.update(now);
    }
    const moving = this.crew.moving;
    if (moving) this.stage.refreshShadows();
    if (this.scheduler.shouldDraw(now, moving)) this.stage.render();
  };

  resize() {
    if (this.room) this.stage.fitTo(this.room.built.root);
    this.scheduler.invalidate();
  }

  private onInput = () => this.scheduler.input(performance.now());
  private onVisibility = () => {
    this.scheduler.visible = !document.hidden;
    this.scheduler.invalidate();
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.stage.dispose();
  }
}
