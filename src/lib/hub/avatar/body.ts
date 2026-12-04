import {
  CanvasTexture,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type Bone,
  type Material,
} from "three";
import { ellipsoid, joint, tube as rigidTube } from "../shapes";
import { shade } from "./face";
import type { AvatarLook } from "./look";
import { SPINE, type Rig } from "./rig";
import { skinnedTube, stations, type Tube } from "./skin";

type Station = [number, number, number];

/** Torso widths [t, half-width, half-depth] from crotch (0) to the top of the neck (1). */
const TORSO: Record<"male" | "female", Station[]> = {
  male: [
    [0, 0.05, 0.05],
    [0.07, 0.15, 0.1],
    [0.16, 0.155, 0.105],
    [0.32, 0.14, 0.098],
    [0.47, 0.158, 0.108],
    [0.59, 0.175, 0.112],
    [0.69, 0.19, 0.105],
    [0.78, 0.175, 0.09],
    [0.84, 0.11, 0.075],
    [0.88, 0.064, 0.06],
    [1, 0.058, 0.056],
  ],
  female: [
    [0, 0.05, 0.05],
    [0.07, 0.158, 0.105],
    [0.16, 0.168, 0.11],
    [0.32, 0.122, 0.088],
    [0.47, 0.132, 0.1],
    [0.56, 0.145, 0.122],
    [0.66, 0.15, 0.1],
    [0.76, 0.155, 0.085],
    [0.83, 0.1, 0.07],
    [0.88, 0.056, 0.054],
    [1, 0.051, 0.05],
  ],
};

const ARM: Station[] = [
  [0, 0.05, 0.05],
  [0.15, 0.048, 0.046],
  [0.5, 0.035, 0.036],
  [0.72, 0.036, 0.034],
  [1, 0.026, 0.022],
];

const LEG: Station[] = [
  [0, 0.088, 0.09],
  [0.2, 0.08, 0.08],
  [0.45, 0.054, 0.056],
  [0.52, 0.05, 0.054],
  [0.66, 0.055, 0.062],
  [0.95, 0.033, 0.035],
  [1, 0.03, 0.032],
];

/** Where clothes end, as t along the torso. */
const NECKLINE = 0.86;
const WAIST = 0.32;

interface Ctx {
  rig: Rig;
  look: AvatarLook;
  skin: Material;
  top: Material;
  bottom: Material;
  shoe: Material;
  trim: Material;
}

/** Builds the skin, clothes and shoes onto the rig. */
export function buildBody(rig: Rig, look: AvatarLook) {
  const c: Ctx = {
    rig,
    look,
    skin: new MeshStandardMaterial({ color: look.skin, roughness: 0.55 }),
    top: fabric(look.topColor),
    bottom: fabric(look.bottomColor, look.bottom === "jeans"),
    shoe: fabric(look.shoeColor),
    trim: fabric(shade(look.topColor, -0.22)),
  };
  addSkin(c);
  addTop(c);
  addBottom(c);
  addShoes(c);
  addHands(c);
}

// Paths along the bones -------------------------------------------------------

function at(rig: Rig, bone: Bone, dy = 0) {
  const p = bone.getWorldPosition(new Vector3());
  rig.root.worldToLocal(p);
  return p.add(new Vector3(0, dy, 0));
}

function torsoPath(rig: Rig): Pick<Tube, "bones" | "points"> {
  const j = rig.joints;
  return {
    bones: [j.hips, j.spine, j.chest, j.neck],
    points: [
      at(rig, j.hips, -SPINE.pelvis),
      at(rig, j.spine),
      at(rig, j.chest),
      at(rig, j.neck),
      at(rig, j.neck, 0.09),
    ],
  };
}

/**
 * Limbs start a little inside the body, bound to the chest or hips, so the
 * shoulder and hip bend smoothly instead of showing a ball joint.
 * `f` is how much of the tube that hidden root takes up.
 */
interface LimbPath extends Pick<Tube, "bones" | "points"> {
  f: number;
}

function limbPath(bones: Bone[], points: Vector3[]): LimbPath {
  const root = points[0].distanceTo(points[1]);
  let total = 0;
  for (let i = 1; i < points.length; i++) total += points[i].distanceTo(points[i - 1]);
  return { bones, points, f: root / total };
}

function armPath(rig: Rig, side: "L" | "R"): LimbPath {
  const j = rig.joints;
  const s = j[`shoulder${side}`];
  const e = j[`elbow${side}`];
  const shoulder = at(rig, s);
  const inner = shoulder
    .clone()
    .multiply(new Vector3(0.45, 1, 1))
    .add(new Vector3(0, -0.06, 0));
  return limbPath([j.chest, s, e], [inner, shoulder, at(rig, e), at(rig, e, -rig.p.forearm)]);
}

function legPath(rig: Rig, side: "L" | "R"): LimbPath {
  const j = rig.joints;
  const h = j[`hip${side}`];
  const k = j[`knee${side}`];
  const hip = at(rig, h);
  const inner = hip
    .clone()
    .multiply(new Vector3(0.7, 1, 1))
    .add(new Vector3(0, 0.09, 0));
  return limbPath([j.hips, h, k], [inner, hip, at(rig, k), at(rig, j[`ankle${side}`])]);
}

/** A profile for a limb, with `t` running over the visible part only (0 at shoulder or hip). */
function limbProfile(path: LimbPath, table: Station[], k: number) {
  const f = stations(table);
  return (t: number): [number, number] => {
    const [x, z] = f(Math.max(0, (t - path.f) / (1 - path.f)));
    const root = t < path.f ? 0.75 + 0.25 * (t / path.f) : 1; // rounds off the shoulder
    return [x * k * root, z * k * root];
  };
}

/** Converts a position on the visible limb to a position on the whole tube. */
const along = (path: LimbPath, t: number) => path.f + t * (1 - path.f);

function add(c: Ctx, tube: Tube, material: Material) {
  c.rig.root.add(skinnedTube(tube, material, c.rig.skeleton));
}

// Skin ------------------------------------------------------------------------

function addSkin(c: Ctx) {
  const g = c.rig.p.girth;
  const male = c.look.body === "male";
  add(c, { ...torsoPath(c.rig), profile: torsoProfile(c), capStart: true }, c.skin);
  for (const side of ["L", "R"] as const) {
    const arm = armPath(c.rig, side);
    const armProfile = limbProfile(arm, ARM, g * (male ? 1.12 : 1));
    add(c, { ...arm, profile: armProfile, capStart: true, capEnd: true }, c.skin);
    const leg = legPath(c.rig, side);
    add(c, { ...leg, profile: limbProfile(leg, LEG, g * (male ? 1.04 : 1)), capEnd: true }, c.skin);
  }
}

/** Tops hang a little wider over the hips than the body underneath. */
function hangsLoose(profile: (t: number) => [number, number]) {
  return (t: number): [number, number] => {
    const [x, z] = profile(t);
    const flare = Math.max(0, 0.3 - t) / 0.3;
    return [x + flare * 0.03, z + flare * 0.018];
  };
}

function torsoProfile(c: Ctx) {
  const g = c.rig.p.girth;
  const f = stations(TORSO[c.look.body]);
  return (t: number): [number, number] => {
    const [x, z] = f(t);
    const k = t > 0.86 ? 1 + (g - 1) * 0.3 : g; // the neck thickens less than the body
    return [x * k, z * k];
  };
}

// Clothes ---------------------------------------------------------------------

const LONG_SLEEVES = ["longsleeve", "sweater", "hoodie", "jacket", "blazer", "techwear"];

function addTop(c: Ctx) {
  const { look } = c;
  const torso = { ...torsoPath(c.rig), profile: hangsLoose(torsoProfile(c)) };
  const bottomEdge = look.top === "crop" ? 0.45 : look.top === "dress" ? 0.02 : 0.1;
  const open = look.top === "jacket" ? 0.9 : look.top === "blazer" ? 0.55 : 0;
  if (open)
    add(
      c,
      { ...torso, from: 0.12, to: NECKLINE - 0.01, offset: 0.014 },
      fabric(look.top === "blazer" ? "#f4f1ea" : "#2b2d42"),
    );
  add(
    c,
    {
      ...torso,
      from: bottomEdge,
      to: look.top === "tank" ? 0.83 : NECKLINE,
      offset: open ? 0.024 : 0.018,
      frontGap: open,
    },
    c.top,
  );
  addSleeves(c);
  if (look.top === "hoodie") addHoodie(c);
  if (look.top === "sweater" || look.top === "techwear") {
    const high = look.top === "techwear";
    add(
      c,
      { ...torso, from: NECKLINE - 0.03, to: high ? 0.97 : 0.89, offset: high ? 0.028 : 0.022 },
      c.trim,
    );
  }
  if (look.top === "techwear") addTechStrip(c);
  if (look.top === "dress") c.rig.joints.hips.add(flare(0.42, c.top));
}

function addSleeves(c: Ctx) {
  const { look, rig } = c;
  if (look.top === "tank" || look.top === "dress") return;
  const long = LONG_SLEEVES.includes(look.top);
  const g = rig.p.girth * (look.body === "male" ? 1.12 : 1);
  for (const side of ["L", "R"] as const) {
    const path = armPath(rig, side);
    const arm = { ...path, profile: limbProfile(path, ARM, g) };
    const end = along(path, long ? 0.96 : 0.36);
    add(c, { ...arm, to: end, offset: long ? 0.012 : 0.016, capStart: true }, c.top);
    if (long) add(c, { ...arm, from: along(path, 0.88), to: end + 0.01, offset: 0.018 }, c.trim);
  }
}

function addHoodie(c: Ctx) {
  const chest = c.rig.joints.chest;
  // The hood lies folded on the upper back.
  const g = c.rig.p.girth;
  const hood = ellipsoid(0.1 * g, 0.075, 0.035, c.top, 0, 0.16, -0.1 * g);
  hood.rotation.x = -0.25;
  chest.add(hood);
  for (const s of [-1, 1]) {
    const string = rigidTube(0.1, 0.005, 0.005, fabric("#f4f1ea"), 0.2);
    string.position.set(s * 0.035, 0.15, 0.115 * c.rig.p.girth);
    chest.add(string);
  }
}

function addTechStrip(c: Ctx) {
  const glow = new MeshStandardMaterial({
    color: "#5ee7ff",
    emissive: "#5ee7ff",
    emissiveIntensity: 1.6,
  });
  const strip = ellipsoid(0.008, 0.11, 0.006, glow, 0.05, 0.1, 0.112 * c.rig.p.girth);
  strip.rotation.z = 0.5;
  c.rig.joints.chest.add(strip);
}

function addBottom(c: Ctx) {
  const { look, rig } = c;
  if (look.top === "dress") return;
  const torso = { ...torsoPath(rig), profile: torsoProfile(c) };
  add(c, { ...torso, from: 0, to: WAIST, offset: 0.01, capStart: true }, c.bottom);
  // A belt only shows under short tops; longer tops hang over the waistband.
  if (look.top === "crop" && look.bottom !== "skirt")
    add(c, { ...torso, from: WAIST - 0.03, to: WAIST + 0.005, offset: 0.016 }, fabric("#2a2420"));
  if (look.bottom === "skirt") return void rig.joints.hips.add(flare(0.3, c.bottom));
  const g = rig.p.girth * (look.body === "male" ? 1.04 : 1);
  const length = look.bottom === "shorts" ? 0.42 : 0.97;
  const loose = look.bottom === "joggers" || look.bottom === "cargo";
  for (const side of ["L", "R"] as const) {
    const path = legPath(rig, side);
    const leg = { ...path, profile: limbProfile(path, LEG, g) };
    add(c, { ...leg, to: along(path, length), offset: loose ? 0.016 : 0.01 }, c.bottom);
    if (look.bottom === "joggers")
      add(c, { ...leg, from: along(path, 0.9), to: along(path, 0.98), offset: 0.013 }, c.trim);
    if (look.bottom === "cargo") addCargoPocket(c, side);
  }
}

function addCargoPocket(c: Ctx, side: "L" | "R") {
  const s = side === "L" ? 1 : -1;
  const pocket = ellipsoid(
    0.03,
    0.06,
    0.05,
    fabric(shade(c.look.bottomColor, -0.15)),
    s * 0.085,
    -0.22,
    0.01,
  );
  c.rig.joints[`hip${side}`].add(pocket);
}

/** A skirt hanging from the hips, flaring out. */
function flare(length: number, material: Material) {
  const skirt = rigidTube(length, 0.165, 0.3, material, -0.02);
  skirt.scale.z = 0.78;
  return skirt;
}

// Shoes and hands -------------------------------------------------------------

function addShoes(c: Ctx) {
  const { look } = c;
  const sole = fabric(look.shoes === "boots" ? "#2a2018" : "#f4f1ea");
  for (const side of ["L", "R"] as const) {
    const ankle = c.rig.joints[`ankle${side}`];
    const knee = c.rig.joints[`knee${side}`];
    const foot = look.shoes === "barefoot" || look.shoes === "sandals" ? c.skin : c.shoe;
    ankle.add(ellipsoid(0.047, 0.042, 0.105, foot, 0, -0.032, 0.045));
    if (look.shoes !== "barefoot")
      ankle.add(
        ellipsoid(0.052, 0.014, 0.112, look.shoes === "sandals" ? c.shoe : sole, 0, -0.066, 0.045),
      );
    if (look.shoes === "boots" || look.shoes === "high-tops") {
      const shaft = rigidTube(look.shoes === "boots" ? 0.16 : 0.1, 0.045, 0.048, c.shoe);
      shaft.position.y = -c.rig.p.shin + (look.shoes === "boots" ? 0.13 : 0.08);
      knee.add(shaft);
    }
    if (look.shoes === "slippers") ankle.add(ellipsoid(0.06, 0.04, 0.11, c.shoe, 0, -0.03, 0.05));
    if (look.shoes === "sandals") ankle.add(ellipsoid(0.05, 0.01, 0.02, c.shoe, 0, -0.035, 0.08));
  }
}

/** Mitten-like hands: a palm, four fingers and a thumb. */
function addHands(c: Ctx) {
  for (const side of ["L", "R"] as const) {
    const s = side === "L" ? 1 : -1;
    const hand = joint(0, -c.rig.p.forearm + 0.005, 0);
    hand.add(ellipsoid(0.016, 0.042, 0.038, c.skin, 0, -0.035, 0.004));
    for (let i = 0; i < 4; i++) {
      const z = -0.022 + i * 0.0145;
      const finger = ellipsoid(0.0095, 0.03 - Math.abs(i - 1.5) * 0.003, 0.0085, c.skin);
      finger.position.set(s * 0.003, -0.085, z + 0.004);
      finger.rotation.x = -0.12 + i * 0.08;
      hand.add(finger);
    }
    const thumb = ellipsoid(0.01, 0.026, 0.01, c.skin, s * 0.008, -0.04, 0.038);
    thumb.rotation.set(0.5, 0, s * 0.3);
    hand.add(thumb);
    c.rig.joints[`elbow${side}`].add(hand);
  }
}

// Materials -------------------------------------------------------------------

let weave: CanvasTexture | null = null;
let denim: CanvasTexture | null = null;

/** A cloth material with a faint woven texture, tinted with the colour. */
function fabric(color: string, jeans = false) {
  return new MeshStandardMaterial({
    color,
    roughness: 0.85,
    map: jeans ? denimTexture() : weaveTexture(),
  });
}

function noiseTexture(draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(4, 4);
  return t;
}

function weaveTexture() {
  weave ??= noiseTexture((ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 400; i++) {
      const v = 225 + ((i * 37) % 30);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect((i * 13) % 64, (i * 29) % 64, 2, 1);
    }
  });
  return weave;
}

function denimTexture() {
  denim ??= noiseTexture((ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    for (let i = -64; i < 64; i += 3) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 64, 64);
      ctx.stroke();
    }
  });
  return denim;
}
