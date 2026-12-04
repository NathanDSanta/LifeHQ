import { Group, Vector3 } from "three";
import { disposeTree } from "../shapes";
import { buildBody } from "./body";
import { type Expression } from "./face";
import { buildHead, type Head } from "./head";
import type { AvatarLook } from "./look";
import { JOINTS, blendPose, idlePose, poseFor, smoothing, type Pose, type PoseInput } from "./pose";
import { buildRig, hipHeight, type Rig } from "./rig";

/** How far the hips sit above a seat, in metres. */
const SEAT_DEPTH = 0.1;
const BED_THICKNESS = 0.12;

/** The built-in character: a jointed little person dressed from an AvatarLook. */
export class Avatar {
  readonly root = new Group();
  private rig!: Rig;
  private head!: Head;
  private pose: Pose = idlePose(0);
  private blinkIn = 2;
  private blinkLeft = 0;
  private sway = 0;

  constructor(look: AvatarLook) {
    this.setLook(look);
  }

  setLook(look: AvatarLook) {
    if (this.rig) {
      this.root.remove(this.rig.root);
      disposeTree(this.rig.root);
    }
    this.rig = buildRig(look);
    buildBody(this.rig, look);
    this.head = buildHead(look, this.rig.p.headR);
    this.rig.joints.head.add(this.head.group);
    this.rig.root.traverse((o) => (o.castShadow = true));
    this.root.add(this.rig.root);
  }

  update(dt: number, input: PoseInput, speed: number) {
    const target = this.withPlacement(poseFor(input), input.activity);
    const rate = input.activity === "walk" || input.activity === "dance" ? 18 : 7;
    this.pose = blendPose(this.pose, target, smoothing(rate, dt));
    this.applyPose();
    this.updateFace(dt, input.activity);
    this.swingHair(dt, input.t, speed);
  }

  /** Lowers the body onto a seat or lays it flat on a bed. */
  private withPlacement(pose: Pose, activity: PoseInput["activity"]): Pose {
    const hips = hipHeight(this.rig.p);
    if (activity === "sit") return { ...pose, lift: pose.lift - hips + SEAT_DEPTH };
    if (activity === "lie") return { ...pose, lift: pose.lift + BED_THICKNESS };
    return pose;
  }

  private applyPose() {
    const { joints, body, p } = this.rig;
    for (const j of JOINTS) {
      const r = this.pose.joints[j] ?? [0, 0, 0];
      joints[j].rotation.set(r[0], r[1], r[2]);
    }
    body.position.y = this.pose.lift;
    body.rotation.x = this.pose.pitch;
    // Lying down tips the body around the feet; slide it so the hips stay over the bed.
    body.position.z = (-this.pose.pitch / (Math.PI / 2)) * hipHeight(p);
  }

  private updateFace(dt: number, activity: PoseInput["activity"]) {
    this.blinkIn -= dt;
    this.blinkLeft -= dt;
    if (this.blinkIn <= 0) {
      this.blinkIn = 2 + Math.random() * 4;
      this.blinkLeft = 0.13;
    }
    this.head.setExpression(expressionFor(activity, this.blinkLeft > 0));
  }

  private swingHair(dt: number, t: number, speed: number) {
    this.sway += (Math.min(1, speed) * 0.55 - this.sway) * smoothing(5, dt);
    for (const piece of this.head.swing) piece.rotation.x = this.sway + Math.sin(t * 2.2) * 0.05;
  }

  /** Where a part of the body is in the world, e.g. to aim a camera at the face. */
  partPosition(part: "head" | "chest" | "hips" | "knees" | "feet"): Vector3 {
    const j = this.rig.joints;
    const bone = { head: j.head, chest: j.chest, hips: j.hips, knees: j.kneeL, feet: j.ankleL }[
      part
    ];
    this.root.updateMatrixWorld(true);
    const p = bone.getWorldPosition(new Vector3());
    if (part === "head") p.y += this.rig.p.headR * 0.95 * this.rig.root.scale.y;
    if (part === "knees" || part === "feet") p.x = this.root.getWorldPosition(new Vector3()).x;
    return p;
  }

  dispose() {
    disposeTree(this.root);
  }
}

function expressionFor(activity: PoseInput["activity"], blinking: boolean): Expression {
  if (activity === "lie") return "sleep";
  if (activity === "dance" || activity === "wave") return "happy";
  return blinking ? "blink" : "normal";
}
