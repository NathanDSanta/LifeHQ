import {
  CanvasTexture,
  SRGBColorSpace,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
  type Texture,
} from "three";
import { drawBrows, drawEyes, drawMouth, halves, type EyeShape, type MouthShape } from "./faceDraw";

export const EXPRESSIONS = [
  "neutral",
  "happy",
  "laugh",
  "surprised",
  "sad",
  "angry",
  "sleepy",
  "wink",
  "playful",
] as const;
export type Expression = (typeof EXPRESSIONS)[number];

interface Recipe {
  eyes: EyeShape;
  mouth: MouthShape;
  /** How far the brows go up, in face-picture pixels. */
  lift: number;
  /** Brow tilt in radians: positive is worried, negative is cross. */
  tilt: number;
}

const RECIPES: Record<Expression, Recipe> = {
  neutral: { eyes: "open", mouth: "own", lift: 0, tilt: 0 },
  happy: { eyes: "happy", mouth: "smile", lift: 4, tilt: 0 },
  laugh: { eyes: "happy", mouth: "grin", lift: 6, tilt: 0 },
  surprised: { eyes: "wide", mouth: "o", lift: 10, tilt: 0 },
  sad: { eyes: "open", mouth: "frown", lift: 3, tilt: 0.28 },
  angry: { eyes: "open", mouth: "flat", lift: -4, tilt: -0.32 },
  sleepy: { eyes: "closed", mouth: "own", lift: -2, tilt: 0.08 },
  wink: { eyes: "wink", mouth: "smile", lift: 3, tilt: 0 },
  playful: { eyes: "open", mouth: "cat", lift: 3, tilt: 0 },
};

/** Seconds a blink keeps the eyes shut, and the range of seconds between blinks. */
const BLINK = 0.13;
const BLINK_GAP = [2, 5.5] as const;

type Part = "eyes" | "brows" | "mouth";

interface Slot {
  mat: MeshStandardMaterial;
  own: Texture;
  img: CanvasImageSource;
}

/**
 * The character's face: swaps the eyes, brows and mouth pictures to show an
 * expression, and blinks now and then. Drawn pictures are made once and kept.
 */
export class Face {
  private slots: Partial<Record<Part, Slot>> = {};
  private made = new Map<string, Texture>();
  private eyeBoxes;
  private browBoxes;
  private expression: Expression = "neutral";
  private blinkIn = gap();
  private blinkLeft = 0;

  constructor(model: Object3D) {
    model.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh || !/Mask_/.test(mesh.name)) return;
      const part: Part = /Eyebrows/.test(mesh.name)
        ? "brows"
        : /Eyes/.test(mesh.name)
          ? "eyes"
          : "mouth";
      const mat = mesh.material as MeshStandardMaterial;
      const img = mat.map?.image as CanvasImageSource | undefined;
      if (mat.map && img) this.slots[part] = { mat, own: mat.map, img };
    });
    this.eyeBoxes = this.slots.eyes && halves(this.slots.eyes.img);
    this.browBoxes = this.slots.brows && halves(this.slots.brows.img);
  }

  set(expression: Expression) {
    if (expression === this.expression) return;
    this.expression = expression;
    this.show();
  }

  /** Blinks every few seconds, unless the eyes are already shut. */
  update(dt: number) {
    if (this.blinkLeft > 0) {
      this.blinkLeft -= dt;
      if (this.blinkLeft <= 0) this.show();
      return;
    }
    this.blinkIn -= dt;
    if (this.blinkIn > 0) return;
    this.blinkIn = gap();
    if (RECIPES[this.expression].eyes !== "open") return;
    this.blinkLeft = BLINK;
    this.show("closed");
  }

  private show(eyes?: EyeShape) {
    const r = RECIPES[this.expression];
    const shape = eyes ?? r.eyes;
    this.use("eyes", shape === "open", `eyes:${shape}`, (img) =>
      drawEyes(img, this.eyeBoxes!, shape),
    );
    this.use("mouth", r.mouth === "own", `mouth:${r.mouth}`, (img) => drawMouth(img, r.mouth));
    const still = r.lift === 0 && r.tilt === 0;
    this.use("brows", still, `brows:${r.lift}:${r.tilt}`, (img) =>
      drawBrows(img, this.browBoxes!, r.lift, r.tilt),
    );
  }

  /** Puts the part's own picture back, or a drawn one (made the first time). */
  private use(
    part: Part,
    own: boolean,
    key: string,
    draw: (img: CanvasImageSource) => HTMLCanvasElement,
  ) {
    const slot = this.slots[part];
    if (!slot) return;
    if (own) {
      slot.mat.map = slot.own;
      return;
    }
    let tex = this.made.get(key);
    if (!tex) {
      tex = new CanvasTexture(draw(slot.img));
      tex.flipY = false;
      tex.colorSpace = SRGBColorSpace;
      this.made.set(key, tex);
    }
    slot.mat.map = tex;
  }

  dispose() {
    for (const slot of Object.values(this.slots)) slot.mat.map = slot.own;
    for (const tex of this.made.values()) tex.dispose();
    this.made.clear();
  }
}

function gap() {
  return BLINK_GAP[0] + Math.random() * (BLINK_GAP[1] - BLINK_GAP[0]);
}
