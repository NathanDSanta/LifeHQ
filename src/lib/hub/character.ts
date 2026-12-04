import { AnimationMixer, Box3, Group, Vector3, type AnimationClip, type Object3D } from "three";
import { Avatar } from "./avatar/avatar";
import { DEFAULT_LOOK, type AvatarLook } from "./avatar/look";
import { EMOTE_SECONDS, type Activity } from "./avatar/pose";
import { distance, resolveMove, stepTowards, type Box2, type Vec2 } from "./movement";

const SPEED = 2.2; // metres per second
const STRIDE = 1.1; // metres per full walk cycle
const FIDGETS: Activity[] = ["look", "stretch", "look", "wave"];
/** Seats whose label matches this are for lying down. */
const BED = /bed|bunk|hammock|futon/i;
/** Clip names tried, in order, for each activity of a Blender model. */
const CLIP_NAMES: Record<Activity, string[]> = {
  idle: ["idle"],
  walk: ["walk", "run"],
  sit: ["sit"],
  lie: ["sleep", "lie", "sit"],
  read: ["read", "sit"],
  play: ["play", "sit"],
  wave: ["wave", "idle"],
  dance: ["dance", "idle"],
  stretch: ["stretch", "idle"],
  look: ["look", "idle"],
};

/** What you can do on a seat. Lying down needs a long seat like a sofa or a bed. */
export type SeatPose = "sit" | "lie" | "read" | "play";
const LONG_SEAT = 1.4;

/**
 * The player character. The built-in one is dressed from an AvatarLook; a Blender
 * model (.glb) can replace it, and its animations are used by name (Idle, Walk,
 * Sit, Sleep, Wave, Dance) when present.
 */
export class Character {
  readonly root = new Group();
  pos: Vec2 = { x: 0, z: 1 };
  target: Vec2 | null = null;
  seat: Object3D | null = null;
  activity: Activity = "idle";
  private avatar: Avatar | null;
  private model: Object3D | null = null;
  private lying = false;
  private seatPose: SeatPose = "sit";
  /** True when the current seat is long enough to lie down on. */
  canLie = false;
  private since = 0;
  private idleFor = 0;
  private nextFidget = 8;
  private emote: Activity | null = null;
  private phase = 0;
  private mixer: AnimationMixer | null = null;
  private clips: AnimationClip[] = [];
  private playing = "";

  constructor(look: AvatarLook = DEFAULT_LOOK) {
    this.avatar = new Avatar(look);
    this.root.add(this.avatar.root);
  }

  /** Dresses the built-in character (and drops any Blender model). */
  setLook(look: AvatarLook) {
    this.dropModel();
    if (this.avatar) return this.avatar.setLook(look);
    this.avatar = new Avatar(look);
    this.root.add(this.avatar.root);
  }

  /** Swaps the built-in character for a model made in Blender. */
  useModel(model: Object3D, clips: AnimationClip[]) {
    this.dropModel();
    if (this.avatar) {
      this.root.remove(this.avatar.root);
      this.avatar.dispose();
      this.avatar = null;
    }
    model.traverse((o) => (o.castShadow = true));
    this.model = model;
    this.root.add(model);
    this.clips = clips;
    this.mixer = clips.length ? new AnimationMixer(model) : null;
    this.playing = "";
  }

  private dropModel() {
    if (!this.model) return;
    this.root.remove(this.model);
    this.model = null;
    this.mixer = null;
  }

  get walking() {
    return this.target !== null;
  }

  walkTo(target: Vec2) {
    this.stand();
    this.target = target;
  }

  /** Plays a one-off move such as a wave. */
  play(move: Activity) {
    if (this.seat || this.walking) return;
    this.emote = move;
    this.since = 0;
  }

  sitOn(seat: Object3D, label = "") {
    const box = new Box3().setFromObject(seat);
    this.target = null;
    this.seat = seat;
    const long = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    this.canLie = long > LONG_SEAT || BED.test(label);
    this.seatPose = BED.test(label) ? "lie" : "sit";
    this.pos = { x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2 };
    this.place(seat, box);
  }

  /** Switches between sitting, lying down, reading and playing while seated. */
  setSeatPose(pose: SeatPose) {
    if (!this.seat || (pose === "lie" && !this.canLie)) return;
    this.seatPose = pose;
    this.place(this.seat, new Box3().setFromObject(this.seat));
  }

  private place(seat: Object3D, box: Box3) {
    this.lying = this.seatPose === "lie";
    const top = this.lying ? Math.min(box.max.y, 0.55) : Math.min(box.max.y, 0.55) - 0.05;
    this.root.position.set(this.pos.x, top, this.pos.z);
    const longAlongX = box.max.x - box.min.x > box.max.z - box.min.z;
    this.root.rotation.y = this.lying ? (longAlongX ? Math.PI / 2 : 0) : seatFacing(seat, box);
    this.avatar?.holdBook(this.seatPose === "read");
  }

  stand() {
    if (!this.seat) return;
    this.seat = null;
    this.lying = false;
    this.seatPose = "sit";
    this.avatar?.holdBook(false);
    this.root.position.y = 0;
  }

  /** `music` is how loud the music is (0..1); the character dances when it stands around. */
  update(dt: number, time: number, floor: Box2, solids: Box2[], music = 0) {
    if (this.target && !this.seat) this.walk(dt, floor, solids);
    if (!this.seat) this.root.position.set(this.pos.x, 0, this.pos.z);
    this.setActivity(this.chooseActivity(dt, music));
    this.since += dt;
    if (this.activity === "walk") this.phase += (dt * SPEED * Math.PI * 2) / STRIDE;
    const t = time / 1000;
    const input = { activity: this.activity, t, since: this.since, phase: this.phase, beat: music };
    this.avatar?.update(dt, input, this.walking ? 1 : 0);
    this.animateModel(dt);
  }

  private chooseActivity(dt: number, music: number): Activity {
    if (this.seat) return this.lying ? "lie" : this.seatPose;
    if (this.walking) {
      this.emote = null;
      this.idleFor = 0;
      return "walk";
    }
    this.idleFor += dt;
    if (this.emote) {
      if (this.since < (EMOTE_SECONDS[this.emote] ?? 2)) return this.emote;
      this.emote = null;
    }
    if (music > 0.08 && this.idleFor > 1.2) return "dance";
    if (this.idleFor > this.nextFidget) {
      this.nextFidget = this.idleFor + 7 + Math.random() * 9;
      this.play(FIDGETS[Math.floor(Math.random() * FIDGETS.length)]);
      return this.emote ?? "idle";
    }
    return "idle";
  }

  private setActivity(next: Activity) {
    if (next === this.activity) return;
    this.activity = next;
    if (!this.emote) this.since = 0;
  }

  private walk(dt: number, floor: Box2, solids: Box2[]) {
    const target = this.target!;
    const next = resolveMove(this.pos, stepTowards(this.pos, target, SPEED * dt), floor, solids);
    const moved = distance(next, this.pos);
    if (moved > 0.0001) this.turnTowards(Math.atan2(next.x - this.pos.x, next.z - this.pos.z), dt);
    this.pos = next;
    if (distance(next, target) < 0.05 || moved < 0.0001) this.target = null;
  }

  /** Turns smoothly instead of snapping, taking the short way round. */
  private turnTowards(angle: number, dt: number) {
    const current = this.root.rotation.y;
    const diff = Math.atan2(Math.sin(angle - current), Math.cos(angle - current));
    this.root.rotation.y = current + diff * Math.min(1, dt * 14);
  }

  private animateModel(dt: number) {
    if (!this.mixer) return;
    if (this.activity !== this.playing) {
      const clip = this.findClip(this.activity);
      this.mixer.stopAllAction();
      if (clip) this.mixer.clipAction(clip).play();
      this.playing = this.activity;
    }
    this.mixer.update(dt);
  }

  private findClip(activity: Activity): AnimationClip | undefined {
    for (const name of CLIP_NAMES[activity]) {
      const clip = this.clips.find((c) => c.name.toLowerCase().includes(name));
      if (clip) return clip;
    }
    return undefined;
  }
}

/** Sit with your back to the backrest (the tallest part of the seat), or face the camera. */
function seatFacing(seat: Object3D, box: Box3): number {
  let back: Box3 | null = null;
  for (const part of seat.children) {
    const b = new Box3().setFromObject(part);
    if (!back || b.max.y > back.max.y) back = b;
  }
  if (!back) return Math.PI / 4;
  const centre = box.getCenter(new Vector3());
  const rest = back.getCenter(new Vector3());
  const dx = centre.x - rest.x;
  const dz = centre.z - rest.z;
  return Math.hypot(dx, dz) > 0.1 ? Math.atan2(dx, dz) : Math.PI / 4;
}
