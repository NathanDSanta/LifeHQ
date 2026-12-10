import { Plane, Raycaster, Vector2, Vector3 } from "three";
import { Crew } from "./crew";
import { nextMode, type ControlEvent, type ControlMode } from "./controlMode";
import { Input } from "./input";
import { approachPoint, grow, inside } from "./movement";
import { Roamer } from "./roamer";
import { Room } from "./room";
import { Stage } from "./stage";
import { interactableFor, type Interactable } from "./tags";
import type { BuiltRoom } from "./rooms";
import { pinPictures } from "./board";
import type { SeatPose } from "./character";
import type { Daylight } from "./sky/daylight";
import type { HubGraphics } from "./render/graphics";
import { PRESETS, presetFor } from "./render/quality";
import { RenderScheduler } from "./render/scheduler";

const REACH = 0.9; // how close you must be to use furniture, in metres

export interface HubCallbacks {
  /** You used a piece of furniture (other than a seat). */
  onInteract: (item: Interactable) => void;
  onModeChange: (mode: ControlMode) => void;
  onHover: (label: string | null) => void;
  /** Called every frame, e.g. to advance the music level. */
  onFrame?: (time: number) => void;
  /** Escape / controller B. */
  onBack?: () => void;
  musicLevel: () => number;
}

/** The game loop: room, character, pets, input and camera together. */
export class HubEngine {
  readonly stage: Stage;
  readonly crew = new Crew();
  /** Decides when to advance and draw, from the GPU mode and the window's state. */
  readonly scheduler = new RenderScheduler();
  mode: ControlMode = "player";
  /** While a console is open, the hub ignores movement keys. */
  paused = false;
  /** Frames drawn in the last second, for the graphics button. */
  fps = 0;
  private hide = false;
  private room: Room | null = null;
  private input = new Input();
  private roamer = new Roamer();
  private raycaster = new Raycaster();
  private pending: Interactable | null = null;
  private frame = 0;
  private drawn: number[] = [];

  constructor(
    container: HTMLElement,
    private cb: HubCallbacks,
    graphics: HubGraphics,
  ) {
    // The adapter is picked when the WebGL context is made, so it follows the mode the hub opened with.
    const power = graphics.gpu === "full" ? "high-performance" : "low-power";
    this.stage = new Stage(container, { powerPreference: power, post: true });
    this.stage.scene.add(this.crew.group);
    this.setGraphics(graphics);
    this.input.attach();
    const canvas = this.stage.renderer.domElement;
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("click", this.onClick);
    canvas.addEventListener("wheel", this.onWheel, { passive: true });
    window.addEventListener("blur", this.onBlur);
    window.addEventListener("focus", this.onFocus);
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onInput, true);
    window.addEventListener("pointerdown", this.onInput, true);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.scheduler.focused = document.hasFocus();
    this.scheduler.visible = !document.hidden;
    this.frame = requestAnimationFrame(this.loop);
  }

  /** A new GPU mode or quality preset: applies at once (the adapter only on the next start). */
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

  /** Skips drawing the room, e.g. while the character creator covers it. */
  get hidden() {
    return this.hide;
  }
  set hidden(value: boolean) {
    this.hide = value;
    this.scheduler.invalidate();
  }

  /** Something changed that must be drawn even though nothing moves (a new outfit). */
  invalidate() {
    this.scheduler.invalidate();
  }

  /** The current picture, then frees the GPU (used when graphics are turned off). */
  snapshot(): string {
    return this.stage.snapshot();
  }

  setRoom(built: BuiltRoom) {
    if (this.room) this.stage.scene.remove(this.room.built.root);
    this.room = new Room(built);
    this.stage.scene.add(built.root);
    this.crew.enter(this.room);
    this.setMode(this.mode === "seated" ? "player" : this.mode);
    pinPictures(this.room, this.pictures);
    if (this.daylight) this.setDaylight(this.daylight);
    this.scheduler.invalidate();
  }

  private pictures: string[] = [];
  private daylight: Daylight | null = null;

  /** Pins pictures (image URLs) to the room's picture boards. */
  setPictures(urls: string[]) {
    this.pictures = urls;
    if (this.room) pinPictures(this.room, urls);
    this.scheduler.invalidate();
  }

  /** Lights the room and paints its windows for the time of day and the weather. */
  setDaylight(light: Daylight) {
    this.daylight = light;
    this.stage.setDaylight(light);
    for (const sky of this.room?.built.skies ?? []) sky.setDaylight(light);
    this.stage.refreshShadows();
    this.scheduler.invalidate();
  }

  /** Sit, lie down, read or play with the pet, while seated. */
  setSeatPose(pose: SeatPose) {
    this.character.setSeatPose(pose);
    this.stage.refreshShadows();
    this.scheduler.invalidate();
  }

  get character() {
    return this.crew.character;
  }

  toggleRoaming() {
    this.event("toggleRoam");
  }

  /** Stand up from a seat, onto the floor just in front of it. */
  standUp() {
    const seat = this.character.seat;
    if (!seat || !this.room) return;
    this.character.stand();
    // Step off on the side facing the camera.
    const box = this.room.boxOf(seat);
    const towardCamera = { x: box.maxX + 5, z: box.maxZ + 5 };
    this.character.pos = approachPoint(towardCamera, box, 0.65);
    this.event("stand");
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.input.detach();
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("focus", this.onFocus);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("keydown", this.onInput, true);
    window.removeEventListener("pointerdown", this.onInput, true);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.stage.dispose();
  }

  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    const { tick, dt } = this.scheduler.frame(now);
    if (!tick) return;
    this.cb.onFrame?.(now);
    if (this.room && !this.hidden) this.tick(dt, now, this.room);
    else if (this.input.back()) this.cb.onBack?.();
    if (this.hidden) return;
    const moving = this.moving();
    if (moving) this.stage.refreshShadows();
    if (this.scheduler.shouldDraw(now, moving)) this.draw(now);
  };

  /** Anything you would see change: people moving, the camera gliding, music pulsing the lights. */
  private moving() {
    return this.crew.moving || this.stage.gliding || this.cb.musicLevel() > 0.02;
  }

  private draw(now: number) {
    this.stage.render();
    this.drawn.push(now);
    while (this.drawn[0] < now - 1000) this.drawn.shift();
    this.fps = this.drawn.length;
  }

  private tick(dt: number, now: number, room: Room) {
    this.readInput(room);
    if (this.mode === "roaming" && !this.paused) this.roamer.update(dt, this.character, room);
    this.crew.update(dt, now, this.cb.musicLevel());
    this.arriveAtPending(room);
    room.update(now);
    for (const sky of room.built.skies ?? []) sky.update(now);
    room.pulse(this.cb.musicLevel());
  }

  private readInput(room: Room) {
    if (this.input.back()) this.cb.onBack?.();
    if (this.paused) return;
    const dir = this.input.direction();
    if (dir) {
      this.event("input");
      if (this.mode === "seated") this.standUp();
      const p = this.character.pos;
      this.pending = null;
      this.character.walkTo({ x: p.x + dir.x * 0.5, z: p.z + dir.z * 0.5 });
    }
    if (this.input.interact()) {
      this.event("input");
      if (this.mode === "seated") return this.standUp();
      const near = this.nearest(room);
      if (near) this.use(near);
    }
  }

  private nearest(room: Room): Interactable | null {
    const p = this.character.pos;
    const close = room.interactables.filter((i) => inside(p, grow(room.boxOf(i.object), REACH)));
    return close[0] ?? null;
  }

  /** Walk to the furniture, then use it on arrival. */
  private goUse(item: Interactable) {
    if (!this.room) return;
    if (this.mode === "seated") this.standUp();
    const target = approachPoint(this.character.pos, this.room.boxOf(item.object), 0.45);
    this.pending = item;
    this.character.walkTo(target);
  }

  private arriveAtPending(room: Room) {
    if (!this.pending || this.character.walking) return;
    const item = this.pending;
    this.pending = null;
    const box = grow(room.boxOf(item.object), REACH);
    if (inside(this.character.pos, box)) this.use(item);
  }

  private use(item: Interactable) {
    if (item.action === "seat") {
      this.character.sitOn(item.object);
      this.event("sit");
    } else {
      this.cb.onInteract(item);
    }
  }

  private event(e: ControlEvent) {
    if (e === "input") this.scheduler.input(performance.now());
    this.setMode(nextMode(this.mode, e));
  }

  private setMode(mode: ControlMode) {
    if (mode === this.mode) return;
    this.mode = mode;
    if (mode !== "roaming") this.roamer.reset();
    this.cb.onModeChange(mode);
  }

  // Mouse --------------------------------------------------------------------

  private pick(event: MouseEvent) {
    const rect = this.stage.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.stage.camera);
    return this.raycaster;
  }

  private hit(event: MouseEvent): Interactable | null {
    if (!this.room) return null;
    const objects = this.room.interactables.map((i) => i.object);
    const hits = this.pick(event).intersectObjects(objects, true);
    return hits.length ? interactableFor(hits[0].object, this.room.interactables) : null;
  }

  /** Did the click land on the character? */
  private hitCharacter(event: MouseEvent): boolean {
    return this.pick(event).intersectObject(this.character.root, true).length > 0;
  }

  private onPointerMove = (event: PointerEvent) => {
    this.scheduler.input(performance.now());
    const item = this.paused ? null : this.hit(event);
    const you = !item && !this.paused && this.hitCharacter(event);
    this.stage.renderer.domElement.style.cursor = item || you ? "pointer" : "default";
    this.cb.onHover(item?.label ?? (you ? "Say hi" : null));
  };

  private onClick = (event: MouseEvent) => {
    if (this.paused || !this.room) return;
    this.event("input");
    if (this.hitCharacter(event)) return this.character.play("wave");
    const item = this.hit(event);
    if (item) return this.goUse(item);
    const point = this.pick(event).ray.intersectPlane(
      new Plane(new Vector3(0, 1, 0), 0),
      new Vector3(),
    );
    if (!point) return;
    if (this.mode === "seated") this.standUp();
    this.pending = null;
    this.character.walkTo({ x: point.x, z: point.z });
  };

  private onWheel = (event: WheelEvent) => {
    this.scheduler.input(performance.now());
    this.stage.zoom(event.deltaY);
    this.scheduler.invalidate();
  };
  private onBlur = () => {
    this.scheduler.focused = false;
    this.event("blur");
  };
  private onFocus = () => {
    this.scheduler.focused = true;
  };
  private onInput = () => this.scheduler.input(performance.now());
  private onVisibility = () => {
    this.scheduler.visible = !document.hidden;
    this.scheduler.invalidate();
  };
  private onResize = () => {
    this.stage.resize();
    this.scheduler.invalidate();
  };
}
