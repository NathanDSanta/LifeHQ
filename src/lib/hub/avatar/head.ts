import {
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Material,
  Vector3,
} from "three";
import { clothMat, cone, ellipsoid, ring, shell, shinyMat } from "../shapes";
import { FACE_SIZE, FACE_SPAN, drawFace, shade, type Expression } from "./face";
import { buildHair } from "./hair";
import { faceDir, headShape, type HeadShape } from "./headShape";
import type { AvatarLook } from "./look";

export interface Head {
  group: Group;
  /** Hair pieces that swing when the character moves. */
  swing: Group[];
  setExpression: (e: Expression) => void;
}

export function buildHead(look: AvatarLook, r: number): Head {
  const shape = headShape(look);
  const skinTex = paintedSkin(look);
  const skull = new Group();
  skull.position.set(0, r * 0.86, 0.008);
  const head = new Mesh(shaped(new SphereGeometry(1, 160, 112), shape, r), skinTex.material);
  head.castShadow = true;
  skull.add(head);
  const on = (ax: number, ay: number, lift = 1) => shape(faceDir(ax, ay)).multiplyScalar(r * lift);
  const hair = buildHair(look, r, shape);
  const plainSkin = new MeshStandardMaterial({ color: look.skin, roughness: 0.52 });
  if (!hair.coversEars) addEars(skull, look, on, plainSkin, r);
  if (look.facialHair === "beard" || look.facialHair === "full") addBeard(skull, look, shape, r);
  skull.add(hair.group);
  addGlasses(skull, look, on, r);
  addHat(skull, look, r);
  const group = new Group();
  group.add(skull);
  return { group, swing: hair.swing, setExpression: skinTex.set };
}

/** Moves every vertex of a unit sphere onto the head shape. */
function shaped(geo: BufferGeometry, shape: HeadShape, radius: number) {
  const pos = geo.getAttribute("position");
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
    const p = shape(v).multiplyScalar(radius);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * The head's skin is one texture wrapped around the whole sphere: plain skin
 * with soft colour, and the painted face on the front. Repainting the face is
 * how the character blinks and smiles.
 */
const SKIN_W = 2048;
const SKIN_H = 1024;
const FACE_X = ((Math.PI / 2 - FACE_SPAN) / (Math.PI * 2)) * SKIN_W;
const FACE_Y = ((Math.PI / 2 - FACE_SPAN) / Math.PI) * SKIN_H;
const FACE_W = ((FACE_SPAN * 2) / (Math.PI * 2)) * SKIN_W;
const FACE_H = ((FACE_SPAN * 2) / Math.PI) * SKIN_H;

function paintedSkin(look: AvatarLook) {
  const canvas = document.createElement("canvas");
  canvas.width = SKIN_W;
  canvas.height = SKIN_H;
  const ctx = canvas.getContext("2d");
  const face = document.createElement("canvas");
  face.width = face.height = FACE_SIZE;
  const faceCtx = face.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const material = new MeshStandardMaterial({ map: texture, roughness: 0.52 });
  let current: Expression | null = null;
  const set = (e: Expression) => {
    if (e === current || !ctx || !faceCtx) return;
    current = e;
    drawFace(faceCtx, look, e);
    ctx.fillStyle = look.skin;
    ctx.fillRect(0, 0, SKIN_W, SKIN_H);
    ctx.drawImage(face, FACE_X, FACE_Y, FACE_W, FACE_H);
    texture.needsUpdate = true;
  };
  set("normal");
  return { material, set };
}

type On = (ax: number, ay: number, lift?: number) => Vector3;

function addEars(skull: Group, look: AvatarLook, on: On, skin: Material, r: number) {
  for (const s of [-1, 1]) {
    const p = on(s * 1.5, 0.08, 0.97);
    const ear = ellipsoid(r * 0.12, r * 0.24, r * 0.16, skin, p.x, p.y, p.z - r * 0.05);
    ear.rotation.y = s * 0.4;
    skull.add(ear);
    if (look.earrings === "none") continue;
    const gold = shinyMat("#e8c15a");
    const lobe = new Vector3(p.x + s * r * 0.03, p.y - r * 0.24, p.z - r * 0.03);
    if (look.earrings === "studs")
      skull.add(ellipsoid(r * 0.04, r * 0.04, r * 0.04, gold, lobe.x, lobe.y, lobe.z));
    else {
      const hoop = new Mesh(new TorusGeometry(r * 0.1, r * 0.015, 6, 20), gold);
      hoop.position.set(lobe.x, lobe.y - r * 0.09, lobe.z);
      hoop.rotation.y = Math.PI / 2;
      skull.add(hoop);
    }
  }
}

function addBeard(skull: Group, look: AvatarLook, shape: HeadShape, r: number) {
  const m = new MeshStandardMaterial({ color: look.hairColor, roughness: 0.9 });
  const geo = new SphereGeometry(1, 32, 16, Math.PI / 2 - 1.5, 3, Math.PI / 2 + 0.25, 1.2);
  const beard = new Mesh(shaped(geo, shape, r * 1.05), m);
  beard.castShadow = true;
  skull.add(beard);
}

function addGlasses(skull: Group, look: AvatarLook, on: On, r: number) {
  if (look.glasses === "none") return;
  const ax = (74 + look.eyeSpacing * 26) / 256;
  if (look.glasses === "visor") return addVisor(skull, on, r);
  const frame = shinyMat(look.glasses === "sun" ? "#111111" : "#2b2b36");
  const square = look.glasses === "square";
  const rim = r * (0.19 + look.eyeSize * 0.04);
  for (const s of [-1, 1]) {
    const p = on(s * ax, 0.04, 1.13);
    const lens = new Mesh(new TorusGeometry(rim, r * 0.018, 6, square ? 4 : 24), frame);
    lens.position.copy(p);
    lens.rotation.y = s * ax * 0.8;
    if (square) lens.rotation.z = Math.PI / 4;
    skull.add(lens);
    if (look.glasses === "sun") {
      const glass = new Mesh(
        new CylinderGeometry(rim, rim, 0.002, 24),
        new MeshStandardMaterial({
          color: "#151522",
          transparent: true,
          opacity: 0.85,
          roughness: 0.1,
        }),
      );
      glass.rotation.set(Math.PI / 2, 0, 0);
      glass.position.copy(p);
      skull.add(glass);
    }
    const arm = on(s * 1.3, 0.02, 1.08);
    const temple = ellipsoid(r * 0.012, r * 0.012, r * 0.45, frame, arm.x, arm.y, arm.z + r * 0.15);
    skull.add(temple);
  }
  const mid = on(0, 0.0, 1.12);
  skull.add(ellipsoid(r * 0.08, r * 0.015, r * 0.015, frame, mid.x, mid.y, mid.z));
}

/** A glowing band over the eyes. */
function addVisor(skull: Group, on: On, r: number) {
  const glow = new MeshStandardMaterial({
    color: "#5ee7ff",
    emissive: "#5ee7ff",
    emissiveIntensity: 1.2,
    transparent: true,
    opacity: 0.8,
  });
  const geo = new CylinderGeometry(r * 1.12, r * 1.12, r * 0.28, 32, 1, true, -1.2, 2.4);
  const visor = new Mesh(geo, glow);
  const p = on(0, 0.04);
  visor.position.y = p.y;
  skull.add(visor);
}

function addHat(skull: Group, look: AvatarLook, r: number) {
  const m = clothMat(look.hatColor);
  const dark = clothMat(shade(look.hatColor, -0.25));
  if (look.hat === "beanie") {
    const top = shell(r * 1.16, m, { thetaLength: 1.4 });
    top.rotation.x = -0.3;
    const cuff = ring(r * 1.04, r * 0.13, dark, 32);
    cuff.rotation.x = Math.PI / 2 - 0.3;
    cuff.position.set(0, r * 0.32, -r * 0.08);
    skull.add(top, cuff);
  }
  if (look.hat === "cap") {
    const dome = shell(r * 1.12, m, { thetaLength: 1.3 });
    dome.rotation.x = -0.2;
    const brim = ellipsoid(r * 0.7, r * 0.05, r * 0.6, dark, 0, r * 0.42, r * 0.95);
    brim.rotation.x = -0.12;
    skull.add(dome, brim);
  }
  if (look.hat === "headphones") {
    const band = ring(r * 1.15, r * 0.06, m, 32);
    const cups = [-1, 1].map((s) => {
      const cup = new Mesh(new CylinderGeometry(r * 0.32, r * 0.32, r * 0.22, 24), dark);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(s * r * 1.02, 0, 0);
      return cup;
    });
    skull.add(band, ...cups);
  }
  if (look.hat === "cat ears") {
    for (const s of [-1, 1]) {
      const ear = cone(r * 0.3, r * 0.5, m, s * r * 0.6, r * 1.0, -r * 0.05);
      ear.rotation.z = -s * 0.35;
      const inner = cone(r * 0.17, r * 0.3, clothMat("#ffb6c8"), s * r * 0.6, r * 0.97, r * 0.07);
      inner.rotation.z = -s * 0.35;
      skull.add(ear, inner);
    }
  }
}
