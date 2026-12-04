import type { Material } from "three";
import { clothMat, ellipsoid, lathe, limb, ring, skinMat, tube } from "../shapes";
import type { AvatarLook } from "./look";
import { shade } from "./face";
import type { Rig } from "./rig";

type Profile = [number, number][];

/** Torso profiles as [radius, height] pairs, from the bottom up. */
const TORSO: Record<"male" | "female", Record<"pelvis" | "belly" | "chest", Profile>> = {
  male: {
    pelvis: [
      [0, -0.11],
      [0.11, -0.1],
      [0.14, -0.02],
      [0.135, 0.07],
      [0, 0.07],
    ],
    belly: [
      [0, -0.03],
      [0.132, -0.03],
      [0.128, 0.1],
      [0.14, 0.21],
      [0, 0.21],
    ],
    chest: [
      [0, 0],
      [0.14, 0],
      [0.16, 0.08],
      [0.175, 0.16],
      [0.16, 0.21],
      [0.09, 0.25],
      [0, 0.26],
    ],
  },
  female: {
    pelvis: [
      [0, -0.11],
      [0.12, -0.1],
      [0.155, -0.02],
      [0.13, 0.07],
      [0, 0.07],
    ],
    belly: [
      [0, -0.03],
      [0.125, -0.03],
      [0.112, 0.1],
      [0.125, 0.21],
      [0, 0.21],
    ],
    chest: [
      [0, 0],
      [0.125, 0],
      [0.14, 0.08],
      [0.145, 0.15],
      [0.135, 0.2],
      [0.08, 0.24],
      [0, 0.25],
    ],
  },
};

interface Mats {
  skin: Material;
  top: Material;
  bottom: Material;
  shoe: Material;
  sole: Material;
  trim: Material;
}

function materials(look: AvatarLook): Mats {
  return {
    skin: skinMat(look.skin),
    top: clothMat(look.topColor),
    bottom: clothMat(look.bottomColor),
    shoe: clothMat(look.shoeColor),
    sole: clothMat("#f4f1ea"),
    trim: clothMat(shade(look.topColor, -0.2)),
  };
}

/** Dresses the rig: skin, torso, arms, legs, clothes and shoes. */
export function buildBody(rig: Rig, look: AvatarLook) {
  const m = materials(look);
  addTorso(rig, look, m);
  addArms(rig, look, m);
  addLegs(rig, look, m);
  addShoes(rig, look, m);
  addTopDetails(rig, look, m);
}

function addTorso(rig: Rig, look: AvatarLook, m: Mats) {
  const shape = TORSO[look.body];
  const dress = look.top === "dress";
  const pelvis = lathe(shape.pelvis, dress ? m.top : m.bottom);
  const belly = lathe(shape.belly, m.top);
  const chest = lathe(shape.chest, m.top);
  rig.joints.hips.add(pelvis);
  rig.joints.spine.add(belly);
  rig.joints.chest.add(chest);
  if (look.body === "female") {
    for (const s of [-1, 1])
      rig.joints.chest.add(ellipsoid(0.05, 0.045, 0.04, m.top, s * 0.055, 0.12, 0.07));
  }
  const neck = tube(0.1, 0.045, 0.05, m.skin, 0.1);
  neck.position.y = 0.06;
  rig.joints.neck.add(neck);
  if (look.bottom === "skirt" || dress) addSkirt(rig, dress ? m.top : m.bottom, dress);
}

function addSkirt(rig: Rig, material: Material, long: boolean) {
  const skirt = tube(long ? 0.42 : 0.3, 0.15, 0.27, material, 0.02);
  skirt.scale.z = 0.8;
  rig.joints.hips.add(skirt);
}

function addArms(rig: Rig, look: AvatarLook, m: Mats) {
  const { upperArm, forearm, armR } = rig.p;
  const longSleeves = ["longsleeve", "hoodie", "jacket", "sweater"].includes(look.top);
  const shortSleeves = look.top === "tshirt" || look.top === "dress";
  for (const side of ["L", "R"] as const) {
    const shoulder = rig.joints[`shoulder${side}`];
    const elbow = rig.joints[`elbow${side}`];
    shoulder.add(
      ellipsoid(
        armR * 1.35,
        armR * 1.25,
        armR * 1.25,
        longSleeves || shortSleeves ? m.top : m.skin,
      ),
    );
    shoulder.add(limb(upperArm, armR, longSleeves ? m.top : m.skin));
    if (shortSleeves) shoulder.add(tube(upperArm * 0.5, armR + 0.016, armR + 0.02, m.top));
    elbow.add(limb(forearm, armR * 0.88, longSleeves ? m.top : m.skin));
    if (longSleeves) elbow.add(tube(0.04, armR + 0.006, armR + 0.006, m.trim, -forearm + 0.03));
    const hand = ellipsoid(0.042, 0.055, 0.035, m.skin, 0, -forearm - 0.035, 0);
    elbow.add(hand);
  }
}

function addLegs(rig: Rig, look: AvatarLook, m: Mats) {
  const { thigh, shin, limbR } = rig.p;
  const covered = look.top !== "dress" && look.bottom !== "skirt";
  const longLegs = covered && (look.bottom === "pants" || look.bottom === "joggers");
  for (const side of ["L", "R"] as const) {
    const hip = rig.joints[`hip${side}`];
    const knee = rig.joints[`knee${side}`];
    hip.add(limb(thigh, limbR, covered ? m.bottom : m.skin));
    if (look.bottom === "shorts" && covered) {
      hip.add(tube(thigh * 0.65, limbR + 0.012, limbR + 0.018, m.bottom));
    }
    knee.add(limb(shin, limbR * 0.78, longLegs ? m.bottom : m.skin));
    if (look.bottom === "joggers" && covered) {
      knee.add(tube(0.05, limbR * 0.78 + 0.01, limbR * 0.78 + 0.01, m.trim, -shin + 0.04));
    }
  }
}

function addShoes(rig: Rig, look: AvatarLook, m: Mats) {
  for (const side of ["L", "R"] as const) {
    const ankle = rig.joints[`ankle${side}`];
    const build = {
      sneakers: () => [
        ellipsoid(0.058, 0.045, 0.11, m.shoe, 0, -0.03, 0.04),
        ellipsoid(0.062, 0.018, 0.115, m.sole, 0, -0.062, 0.04),
      ],
      boots: () => [
        ellipsoid(0.06, 0.048, 0.11, m.shoe, 0, -0.03, 0.04),
        tube(0.14, 0.062, 0.064, m.shoe, 0.12),
        ellipsoid(0.064, 0.02, 0.115, clothMat("#3a2a20"), 0, -0.064, 0.04),
      ],
      sandals: () => [
        ellipsoid(0.05, 0.035, 0.1, m.skin, 0, -0.03, 0.04),
        ellipsoid(0.058, 0.012, 0.11, m.shoe, 0, -0.064, 0.04),
        ring(0.045, 0.008, m.shoe),
      ],
      slippers: () => [
        ellipsoid(0.075, 0.055, 0.125, m.shoe, 0, -0.025, 0.045),
        ellipsoid(0.03, 0.03, 0.03, clothMat("#ffffff"), 0, 0.01, 0.13),
      ],
      barefoot: () => [ellipsoid(0.05, 0.035, 0.1, m.skin, 0, -0.035, 0.04)],
    }[look.shoes];
    const parts = build();
    if (look.shoes === "sandals") {
      parts[2].rotation.x = Math.PI / 2;
      parts[2].position.set(0, -0.04, 0.06);
    }
    ankle.add(...parts);
  }
}

function addTopDetails(rig: Rig, look: AvatarLook, m: Mats) {
  const chest = rig.joints.chest;
  if (look.top === "hoodie") {
    const hood = ellipsoid(0.13, 0.08, 0.09, m.trim, 0, 0.23, -0.1);
    const pocket = ellipsoid(0.08, 0.04, 0.012, m.trim, 0, 0.05, 0.088);
    rig.joints.spine.add(pocket);
    chest.add(hood);
    for (const s of [-1, 1])
      chest.add(
        tube(0.09, 0.006, 0.006, clothMat("#ffffff"), 0.2)
          .translateX(s * 0.035)
          .translateZ(0.11),
      );
  }
  if (look.top === "jacket") {
    chest.add(ellipsoid(0.05, 0.12, 0.03, clothMat("#f4f1ea"), 0, 0.1, 0.1));
    for (const s of [-1, 1]) chest.add(ellipsoid(0.05, 0.03, 0.06, m.trim, s * 0.07, 0.22, 0.05));
  }
  if (look.top === "sweater") {
    const collar = ring(0.06, 0.018, m.trim);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.24;
    chest.add(collar);
  }
  if (look.top === "tank") {
    for (const s of [-1, 1]) chest.add(ellipsoid(0.03, 0.03, 0.06, m.top, s * 0.1, 0.22, 0));
  }
}
