import { Vector3 } from "three";
import { Avatar } from "../avatar/avatar";
import type { Expression } from "../avatar/face";
import type { AvatarLook } from "../avatar/look";
import type { Activity } from "../avatar/pose";
import { buildPet, type PetBody, type PetMood } from "../pets";
import type { PetLook } from "../pets/look";
import { disposeTree } from "../shapes";
import { framing } from "./framing";
import { CreatorPreview } from "./preview";
import type { View } from "./sections";
import { Thumbnails, type Shot } from "./thumbnails";

export type StudioPose = "idle" | "walk" | "wave" | "dance" | "stretch";
export const POSES: StudioPose[] = ["idle", "walk", "wave", "dance", "stretch"];

const PET_MOOD: Record<StudioPose, PetMood> = {
  idle: "idle",
  walk: "walk",
  wave: "happy",
  dance: "happy",
  stretch: "sit",
};

/** One-shot moves replay every few seconds so you can keep watching them. */
const REPLAY = 4;
const PET_TARGET = new Vector3(0, 0.2, 0);

/**
 * The creator's 3D side: the big preview with your character or a pet on the
 * podium, playing a pose, plus the little pictures for the option tiles.
 */
export class Studio {
  readonly thumbs = new Thumbnails();
  private preview: CreatorPreview;
  private avatar: Avatar | null = null;
  private pet: PetBody | null = null;
  private pose: StudioPose = "idle";
  private since = 0;
  private phase = 0;

  constructor(container: HTMLElement) {
    this.preview = new CreatorPreview(container, (dt, now) => this.step(dt, now / 1000));
  }

  /** Shows the character, rebuilt with `look`. */
  showAvatar(look: AvatarLook) {
    this.dropPet();
    if (this.avatar) this.avatar.setLook(look);
    else this.avatar = new Avatar(look);
    this.preview.show(this.avatar.root);
  }

  /** Shows a pet instead of the character. */
  showPet(look: PetLook) {
    this.dropPet();
    this.pet = buildPet(look);
    this.preview.show(this.pet.root);
  }

  private dropPet() {
    if (this.pet) disposeTree(this.pet.root);
    this.pet = null;
  }

  /** Points the camera at a part of the character, or at the pet. */
  focus(view: View) {
    if (this.pet) return this.preview.place(PET_TARGET.clone(), 2);
    if (this.avatar) {
      const { target, distance } = framing(this.avatar, view);
      this.preview.focus(target, distance);
    }
  }

  spin(angle: number) {
    this.preview.spin(angle);
  }

  /** Holds an expression on the character's face, or null to follow the pose. */
  setExpression(expression: Expression | null) {
    this.avatar?.setExpression(expression);
  }

  setPose(pose: StudioPose) {
    this.pose = pose;
    this.since = 0;
  }

  /** A picture of the character wearing `look`, framed on `view`. */
  async avatarShot(look: AvatarLook, view: View): Promise<Shot> {
    const avatar = new Avatar(look);
    await avatar.ready;
    avatar.update(0.5, { activity: "idle", t: 0, since: 0, phase: 0 }, 0);
    const { target, distance } = framing(avatar, view);
    return { object: avatar.root, target, distance, dispose: () => avatar.dispose() };
  }

  /** A picture of a pet sitting nicely. */
  petShot(look: PetLook): Shot {
    const pet = buildPet(look);
    pet.animate({ t: 0, dt: 1, mood: "idle" });
    return {
      object: pet.root,
      target: new Vector3(0, 0.17, 0),
      distance: 1.25,
      angle: 0.7,
      dispose: () => disposeTree(pet.root),
    };
  }

  private step(dt: number, t: number) {
    this.since += dt;
    if (this.pose === "stretch" && this.since > REPLAY) this.since = 0;
    if (this.pose === "walk") this.phase += dt * 10;
    const activity: Activity = this.pose;
    this.avatar?.update(dt, { activity, t, since: this.since, phase: this.phase, beat: 0.6 }, 0);
    this.pet?.animate({ t, dt, mood: PET_MOOD[this.pose] });
  }

  dispose() {
    this.preview.dispose();
    this.thumbs.dispose();
    this.avatar?.dispose();
    this.dropPet();
  }
}
