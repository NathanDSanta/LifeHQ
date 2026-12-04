import {
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  type Material,
} from "three";
import { clothMat, cone, ellipsoid, ring, shell, shinyMat, skinMat } from "../shapes";
import { FACE_SIZE, drawFace, shade, type Expression } from "./face";
import { buildHair } from "./hair";
import type { AvatarLook, FaceShape } from "./look";

const SHAPES: Record<FaceShape, [number, number, number]> = {
  round: [1, 1, 1],
  oval: [0.95, 1.08, 0.97],
  long: [0.92, 1.15, 0.95],
  wide: [1.08, 0.95, 1],
};

/** Half-width of the face decal around the front of the head, in radians. */
const DECAL = 1.15;

export interface Head {
  group: Group;
  /** Hair pieces that swing when the character moves. */
  swing: Group[];
  setExpression: (e: Expression) => void;
}

export function buildHead(look: AvatarLook, r: number): Head {
  const skull = new Group();
  skull.position.y = r * 0.95;
  skull.scale.set(...SHAPES[look.face]);
  const skin = skinMat(look.skin);
  skull.add(ellipsoid(r, r, r, skin));
  addEars(skull, r, skin);
  addNose(skull, look, r);
  const face = faceDecal(look, r);
  skull.add(face.mesh);
  const hair = buildHair(look, r);
  skull.add(hair.group);
  addGlasses(skull, look, r);
  addHat(skull, look, r);
  const group = new Group();
  group.add(skull);
  return { group, swing: hair.swing, setExpression: face.set };
}

function faceDecal(look: AvatarLook, r: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = FACE_SIZE;
  const ctx = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const material = new MeshStandardMaterial({
    map: texture,
    transparent: true,
    roughness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const start = Math.PI / 2 - DECAL;
  const geo = new SphereGeometry(r * 1.004, 32, 20, start, DECAL * 2, start, DECAL * 2);
  const mesh = new Mesh(geo, material);
  let current: Expression | null = null;
  const set = (e: Expression) => {
    if (e === current || !ctx) return;
    current = e;
    drawFace(ctx, look, e);
    texture.needsUpdate = true;
  };
  set("normal");
  return { mesh, set };
}

function addEars(skull: Group, r: number, skin: Material) {
  for (const s of [-1, 1])
    skull.add(ellipsoid(r * 0.18, r * 0.3, r * 0.14, skin, s * r * 0.97, -r * 0.05, 0));
}

function addNose(skull: Group, look: AvatarLook, r: number) {
  const nose = skinMat(shade(look.skin, -0.08));
  const y = -r * 0.18;
  if (look.nose === "button")
    skull.add(ellipsoid(r * 0.11, r * 0.09, r * 0.08, nose, 0, y, r * 0.98));
  if (look.nose === "small") skull.add(ellipsoid(r * 0.06, r * 0.07, r * 0.05, nose, 0, y, r));
  if (look.nose === "pointy") {
    const tip = cone(r * 0.08, r * 0.22, nose, 0, y, r * 1.02);
    tip.rotation.x = Math.PI / 2;
    skull.add(tip);
  }
}

function addGlasses(skull: Group, look: AvatarLook, r: number) {
  if (look.glasses === "none") return;
  const frame = shinyMat(look.glasses === "sun" ? "#111111" : "#2b2b36");
  const square = look.glasses === "square";
  const y = -r * 0.02;
  const z = r * 1.06;
  for (const s of [-1, 1]) {
    const rim = new Mesh(new TorusGeometry(r * 0.24, r * 0.025, 6, square ? 4 : 20), frame);
    rim.position.set(s * r * 0.33, y, z - Math.abs(s) * r * 0.06);
    if (square) rim.rotation.z = Math.PI / 4;
    skull.add(rim);
    if (look.glasses === "sun") {
      const lens = new Mesh(
        new CylinderGeometry(r * 0.23, r * 0.23, 0.002, 20),
        new MeshStandardMaterial({ color: "#1a1a2e", transparent: true, opacity: 0.85 }),
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.copy(rim.position);
      skull.add(lens);
    }
  }
  const bridge = ellipsoid(r * 0.1, r * 0.02, r * 0.02, frame, 0, y + r * 0.04, z);
  skull.add(bridge);
}

function addHat(skull: Group, look: AvatarLook, r: number) {
  const m = clothMat(look.hatColor);
  const dark = clothMat(shade(look.hatColor, -0.25));
  if (look.hat === "beanie") {
    const top = shell(r * 1.14, m, { thetaLength: 1.35 });
    top.rotation.x = -0.35;
    const cuff = ring(r * 1.0, r * 0.14, dark, 28);
    cuff.rotation.x = Math.PI / 2 - 0.35;
    cuff.position.set(0, r * 0.3, r * 0.1);
    const pompom = ellipsoid(r * 0.22, r * 0.22, r * 0.22, dark, 0, r * 1.15, -r * 0.35);
    skull.add(top, cuff, pompom);
  }
  if (look.hat === "cap") {
    const dome = shell(r * 1.1, m, { thetaLength: 1.25 });
    dome.rotation.x = -0.25;
    const brim = ellipsoid(r * 0.75, r * 0.05, r * 0.6, dark, 0, r * 0.38, r * 0.95);
    brim.rotation.x = -0.15;
    skull.add(dome, brim);
  }
  if (look.hat === "headphones") {
    const band = ring(r * 1.12, r * 0.06, m, 28);
    const cups = [-1, 1].map((s) => {
      const cup = new Mesh(new CylinderGeometry(r * 0.3, r * 0.3, r * 0.2, 20), dark);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(s * r * 1.08, 0, 0);
      return cup;
    });
    skull.add(band, ...cups);
  }
  if (look.hat === "cat ears") {
    for (const s of [-1, 1]) {
      const ear = cone(r * 0.28, r * 0.45, m, s * r * 0.6, r * 0.95, -r * 0.05);
      ear.rotation.z = -s * 0.35;
      const inner = cone(r * 0.16, r * 0.28, clothMat("#ffb6c8"), s * r * 0.6, r * 0.93, r * 0.06);
      inner.rotation.z = -s * 0.35;
      skull.add(ear, inner);
    }
  }
}
