import { Vector3 } from "three";
import type { Avatar } from "../avatar/avatar";
import type { View } from "./sections";

/** Where to aim the camera and from how far, for each part of the body. */
export function framing(avatar: Avatar, view: View): { target: Vector3; distance: number } {
  switch (view) {
    case "face":
      return { target: avatar.partPosition("head").add(new Vector3(0, -0.01, 0)), distance: 0.75 };
    case "head":
      return { target: avatar.partPosition("head").add(new Vector3(0, 0.02, 0)), distance: 1.0 };
    case "torso":
      return { target: avatar.partPosition("chest"), distance: 1.6 };
    case "legs":
      return { target: avatar.partPosition("knees").add(new Vector3(0, 0.15, 0)), distance: 1.7 };
    case "feet":
      return { target: avatar.partPosition("feet").add(new Vector3(0, 0.05, 0)), distance: 0.9 };
    default:
      return { target: avatar.partPosition("hips").add(new Vector3(0, -0.05, 0)), distance: 4.3 };
  }
}
