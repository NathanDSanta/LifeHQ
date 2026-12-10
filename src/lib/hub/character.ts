import { Euler, Group, Quaternion, Vector3, type Object3D } from "three";
import { Avatar } from "./avatar/avatar";
import { DEFAULT_LOOK, type AvatarLook } from "./avatar/look";
import { EMOTE_SECONDS, type Activity } from "./avatar/pose";
import { distance, resolveMove, stepTowards, type Box2, type Vec2 } from "./movement";
import type { SeatSpot } from "./rooms/types";

const FIDGETS: Activity[] = ["look", "stretch", "look", "wave"];
/** What you can do on a seat. Lying down needs a long seat like a sofa or a bed. */
export type SeatPose = "sit" | "lie" | "read" | "play";

/** The player character, dressed from an AvatarLook, walking and sitting around the room. */
export class Character {
  readonly root = new Group();
  pos: Vec2 = { x: 0, z: 1 };
  target: Vec2 | null = null;
  seat: Object3D | null = null;
  activity: Activity = "idle";
  private avatar: Avatar;
  private lying = false;
  private seatPose: SeatPose = "sit";
  /** True when the current seat is long enough to lie down on. */
  canLie = false;
  private since = 0;
  private idleFor = 0;
  private nextFidget = 8;
  private emote: Activity | null = null;

  constructor(look: AvatarLook = DEFAULT_LOOK) {
    this.avatar = new Avatar(look);
    this.root.add(this.avatar.root);
  }

  setLook(look: AvatarLook) {
    this.avatar.setLook(look);
  }

  /** What the character is doing on its seat. */
  get pose(): SeatPose {
    return this.seatPose;
  }

  get walking() {
    return this.target !== null;
  }

  /** Doing something you can see: walking, a move like a wave, or dancing (not just breathing). */
  get busy() {
    return this.walking || this.emote !== null || this.activity === "dance";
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

  sitOn(seat: Object3D) {
    const spot = seat.userData.seat as SeatSpot | undefined;
    this.target = null;
    this.seat = seat;
    this.canLie = !!spot?.lie;
    this.seatPose = spot?.start ?? "sit";
    const p = seat.getWorldPosition(new Vector3());
    this.pos = { x: p.x, z: p.z };
    this.place(seat);
  }

  /** Switches between sitting, lying down, reading and playing while seated. */
  setSeatPose(pose: SeatPose) {
    if (!this.seat || (pose === "lie" && !this.canLie)) return;
    this.seatPose = pose;
    this.place(this.seat);
  }

  /** Puts the body on the seat's cushion, or along it when lying down. */
  private place(seat: Object3D) {
    const spot = (seat.userData.seat as SeatSpot | undefined) ?? { y: 0.4 };
    const lie = this.seatPose === "lie" ? spot.lie : undefined;
    this.lying = !!lie;
    seat.updateWorldMatrix(true, false);
    const at = seat.localToWorld(
      new Vector3(lie?.x ?? 0, lie?.y ?? spot.y, (lie ? lie.z : spot.z) ?? 0),
    );
    const facing = seat.getWorldQuaternion(new Quaternion());
    const turn = new Euler().setFromQuaternion(facing, "YXZ").y;
    this.root.position.copy(at);
    this.root.rotation.y = turn + (lie?.turn ?? 0);
    this.avatar.holdBook(this.seatPose === "read");
  }

  stand() {
    if (!this.seat) return;
    this.seat = null;
    this.lying = false;
    this.seatPose = "sit";
    this.avatar.holdBook(false);
    this.root.position.y = 0;
  }

  /** `music` is how loud the music is (0..1); the character dances when it stands around. */
  update(dt: number, time: number, floor: Box2, solids: Box2[], music = 0) {
    if (this.target && !this.seat) this.walk(dt, floor, solids);
    if (!this.seat) this.root.position.set(this.pos.x, 0, this.pos.z);
    this.setActivity(this.chooseActivity(dt, music));
    this.since += dt;
    const t = time / 1000;
    const input = { activity: this.activity, t, since: this.since, phase: 0, beat: music };
    this.avatar.update(dt, input, this.walking ? 1 : 0);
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
    const next = resolveMove(
      this.pos,
      stepTowards(this.pos, target, this.avatar.walkSpeed * dt),
      floor,
      solids,
    );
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
}
