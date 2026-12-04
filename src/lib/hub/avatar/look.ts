/**
 * What your character looks like. Saved in settings, so it is plain data with
 * no Three.js in it. The option lists below are what the creator offers.
 */
export const BODIES = ["female", "male"] as const;
export const HAIR = [
  "short",
  "buzz",
  "sidepart",
  "undercut",
  "messy",
  "spiky",
  "curly",
  "afro",
  "mohawk",
  "bob",
  "wavy",
  "long",
  "ponytail",
  "braid",
  "pigtails",
  "bun",
  "bald",
] as const;
export const FACES = ["oval", "round", "square", "heart", "long"] as const;
export const EYES = ["round", "almond", "hooded", "upturned", "downturned", "monolid"] as const;
export const BROWS = ["soft", "straight", "arched", "thick", "thin", "none"] as const;
export const NOSES = ["button", "straight", "wide", "pointy", "small"] as const;
export const MOUTHS = ["smile", "neutral", "grin", "smirk", "pout", "open"] as const;
export const FACIAL_HAIR = ["none", "stubble", "mustache", "goatee", "beard", "full"] as const;
export const MARKS = ["none", "freckles", "blush", "mole", "scar", "cyber"] as const;
export const MAKEUP = ["none", "eyeliner", "shadow", "both"] as const;
export const GLASSES = ["none", "round", "square", "sun", "visor"] as const;
export const HATS = ["none", "beanie", "cap", "headphones", "cat ears"] as const;
export const EARRINGS = ["none", "studs", "hoops"] as const;
export const TOPS = [
  "tshirt",
  "tank",
  "crop",
  "longsleeve",
  "sweater",
  "hoodie",
  "jacket",
  "blazer",
  "techwear",
  "dress",
] as const;
export const BOTTOMS = ["pants", "jeans", "cargo", "joggers", "shorts", "skirt"] as const;
export const SHOES = ["sneakers", "boots", "high-tops", "sandals", "slippers", "barefoot"] as const;

export type Body = (typeof BODIES)[number];
export type HairStyle = (typeof HAIR)[number];
export type FaceShape = (typeof FACES)[number];
export type EyeStyle = (typeof EYES)[number];
export type BrowStyle = (typeof BROWS)[number];
export type NoseStyle = (typeof NOSES)[number];
export type MouthStyle = (typeof MOUTHS)[number];
export type FacialHair = (typeof FACIAL_HAIR)[number];
export type Mark = (typeof MARKS)[number];
export type Makeup = (typeof MAKEUP)[number];
export type Glasses = (typeof GLASSES)[number];
export type Hat = (typeof HATS)[number];
export type Earrings = (typeof EARRINGS)[number];
export type Top = (typeof TOPS)[number];
export type Bottom = (typeof BOTTOMS)[number];
export type Shoes = (typeof SHOES)[number];

export interface AvatarLook {
  body: Body;
  /** Sliders, all 0..1 with 0.5 as average. */
  height: number;
  build: number;
  headSize: number;
  jaw: number;
  cheeks: number;
  eyeSize: number;
  eyeSpacing: number;
  noseSize: number;
  mouthWidth: number;
  lips: number;
  skin: string;
  hair: HairStyle;
  hairColor: string;
  face: FaceShape;
  eyes: EyeStyle;
  eyeColor: string;
  brows: BrowStyle;
  nose: NoseStyle;
  mouth: MouthStyle;
  lipColor: string;
  facialHair: FacialHair;
  marks: Mark;
  makeup: Makeup;
  makeupColor: string;
  glasses: Glasses;
  hat: Hat;
  hatColor: string;
  earrings: Earrings;
  top: Top;
  topColor: string;
  bottom: Bottom;
  bottomColor: string;
  shoes: Shoes;
  shoeColor: string;
}

export const SKIN_TONES = [
  "#fbe3d0",
  "#f3cfb3",
  "#e8b996",
  "#d19a72",
  "#b07a52",
  "#8d5a3b",
  "#6b412a",
  "#4a2c1e",
];
export const FANTASY_SKINS = ["#9be3c4", "#a9b8ff", "#d7a6ff", "#9aa3ad"];
export const HAIR_COLORS = [
  "#16121a",
  "#3b2a22",
  "#6a452f",
  "#a8743f",
  "#d6aa63",
  "#f1dca0",
  "#a8432c",
  "#d9d6dc",
  "#ff8fc7",
  "#8b7bff",
  "#3fc1c9",
  "#58d36b",
];
export const EYE_COLORS = [
  "#4a2f22",
  "#7a5230",
  "#3f8f5b",
  "#4f86c6",
  "#8fa3ad",
  "#9b6bd6",
  "#d6a03a",
];
export const LIP_COLORS = ["#c47a72", "#b5585a", "#d97b8c", "#8e3b4a", "#e0a08c", "#5b2b3a"];
export const MAKEUP_COLORS = ["#3a2b3d", "#7b5ea7", "#c0607a", "#3f6fa8", "#c98a3a", "#2f8f7f"];
export const CLOTH_COLORS = [
  "#f4f1ea",
  "#c9c6bd",
  "#2b2d42",
  "#15151b",
  "#e63946",
  "#ff9f43",
  "#ffd166",
  "#06d6a0",
  "#4fd1c5",
  "#5b8cff",
  "#3d5a80",
  "#8b7bff",
  "#ff7eb6",
  "#6b705c",
  "#8a5a3b",
  "#f72585",
];

export const DEFAULT_LOOK: AvatarLook = {
  body: "female",
  height: 0.5,
  build: 0.45,
  headSize: 0.5,
  jaw: 0.4,
  cheeks: 0.5,
  eyeSize: 0.55,
  eyeSpacing: 0.5,
  noseSize: 0.45,
  mouthWidth: 0.5,
  lips: 0.55,
  skin: "#f3cfb3",
  hair: "wavy",
  hairColor: "#6a452f",
  face: "oval",
  eyes: "almond",
  eyeColor: "#4f86c6",
  brows: "soft",
  nose: "button",
  mouth: "smile",
  lipColor: "#c47a72",
  facialHair: "none",
  marks: "none",
  makeup: "eyeliner",
  makeupColor: "#3a2b3d",
  glasses: "none",
  hat: "none",
  hatColor: "#8b7bff",
  earrings: "studs",
  top: "hoodie",
  topColor: "#8b7bff",
  bottom: "jeans",
  bottomColor: "#3d5a80",
  shoes: "sneakers",
  shoeColor: "#f4f1ea",
};

/** Every choice-style field, with the options it accepts. */
export const CHOICES = {
  body: BODIES,
  hair: HAIR,
  face: FACES,
  eyes: EYES,
  brows: BROWS,
  nose: NOSES,
  mouth: MOUTHS,
  facialHair: FACIAL_HAIR,
  marks: MARKS,
  makeup: MAKEUP,
  glasses: GLASSES,
  hat: HATS,
  earrings: EARRINGS,
  top: TOPS,
  bottom: BOTTOMS,
  shoes: SHOES,
} as const;

export const SLIDERS = [
  "height",
  "build",
  "headSize",
  "jaw",
  "cheeks",
  "eyeSize",
  "eyeSpacing",
  "noseSize",
  "mouthWidth",
  "lips",
] as const;
export type Slider = (typeof SLIDERS)[number];

const COLOR_FIELDS = [
  "skin",
  "hairColor",
  "eyeColor",
  "lipColor",
  "makeupColor",
  "hatColor",
  "topColor",
  "bottomColor",
  "shoeColor",
] as const;

const isColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** Options from the first version of the character, mapped to today's. */
const LEGACY: Record<string, Record<string, Record<string, unknown>>> = {
  eyes: {
    sparkle: { eyes: "round" },
    dot: { eyes: "round" },
    sleepy: { eyes: "hooded" },
    lashes: { eyes: "round", makeup: "eyeliner" },
  },
  face: { wide: { face: "round" } },
  extra: {
    blush: { marks: "blush" },
    freckles: { marks: "freckles" },
    stubble: { facialHair: "stubble" },
    beard: { facialHair: "beard" },
    mustache: { facialHair: "mustache" },
  },
};

function upgrade(input: Record<string, unknown>): Record<string, unknown> {
  const out = { ...input };
  for (const [field, map] of Object.entries(LEGACY)) {
    const patch = map[String(input[field])];
    if (patch) Object.assign(out, patch);
  }
  // Version 1 stored height as a scale from 0.9 to 1.1.
  if (typeof input.height === "number" && input.height > 0.85)
    out.height = (input.height - 0.9) / 0.2;
  return out;
}

/** Cleans a saved look: unknown options and broken colours fall back to the defaults. */
export function normalizeLook(raw: unknown): AvatarLook {
  const input = upgrade((raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>);
  const look: AvatarLook = { ...DEFAULT_LOOK };
  for (const [field, options] of Object.entries(CHOICES)) {
    const value = input[field];
    if ((options as readonly unknown[]).includes(value)) Object.assign(look, { [field]: value });
  }
  for (const field of COLOR_FIELDS) if (isColor(input[field])) look[field] = input[field];
  for (const field of SLIDERS) {
    const v = Number(input[field]);
    if (input[field] !== undefined && Number.isFinite(v)) look[field] = Math.min(1, Math.max(0, v));
  }
  return look;
}

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const around = (spread = 0.5) => 0.5 + (Math.random() - 0.5) * spread;

/** A random but sensible look, for the dice button. */
export function randomLook(): AvatarLook {
  const body = pick(BODIES);
  const male = body === "male";
  const sliders = Object.fromEntries(SLIDERS.map((s) => [s, around()]));
  return normalizeLook({
    ...sliders,
    body,
    skin: pick(SKIN_TONES),
    hair: pick(HAIR),
    hairColor: pick(HAIR_COLORS),
    face: pick(FACES),
    eyes: pick(EYES),
    eyeColor: pick(EYE_COLORS),
    brows: pick(BROWS.slice(0, 5)),
    nose: pick(NOSES),
    mouth: pick(MOUTHS.slice(0, 4)),
    lipColor: pick(LIP_COLORS),
    facialHair: male && Math.random() < 0.6 ? pick(FACIAL_HAIR) : "none",
    marks: Math.random() < 0.5 ? pick(MARKS) : "none",
    makeup: !male && Math.random() < 0.6 ? pick(MAKEUP) : "none",
    makeupColor: pick(MAKEUP_COLORS),
    glasses: Math.random() < 0.25 ? pick(GLASSES) : "none",
    hat: Math.random() < 0.2 ? pick(HATS) : "none",
    hatColor: pick(CLOTH_COLORS),
    earrings: Math.random() < 0.4 ? pick(EARRINGS) : "none",
    top: pick(male ? TOPS.filter((t) => t !== "dress" && t !== "crop") : TOPS),
    topColor: pick(CLOTH_COLORS),
    bottom: pick(male ? BOTTOMS.filter((b) => b !== "skirt") : BOTTOMS),
    bottomColor: pick(CLOTH_COLORS),
    shoes: pick(SHOES.slice(0, 4)),
    shoeColor: pick(CLOTH_COLORS),
  });
}

/** Human-friendly name for an option, e.g. "tshirt" -> "T-shirt". */
export function optionLabel(value: string): string {
  const special: Record<string, string> = {
    tshirt: "T-shirt",
    longsleeve: "Long sleeve",
    sidepart: "Side part",
    "high-tops": "High-tops",
    headSize: "Head size",
    eyeSize: "Eye size",
    eyeSpacing: "Eye spacing",
    noseSize: "Nose size",
    mouthWidth: "Mouth width",
    cyber: "Cyber lines",
  };
  return special[value] ?? value.charAt(0).toUpperCase() + value.slice(1);
}
