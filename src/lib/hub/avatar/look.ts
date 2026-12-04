/**
 * What your character looks like. Saved in settings, so it is plain data with
 * no Three.js in it. Every option list below is what the wardrobe offers.
 */
export const BODIES = ["female", "male"] as const;
export const HAIR = [
  "short",
  "buzz",
  "spiky",
  "curly",
  "afro",
  "mohawk",
  "bob",
  "long",
  "ponytail",
  "pigtails",
  "bun",
  "bald",
] as const;
export const EYES = ["round", "almond", "sparkle", "sleepy", "dot", "lashes"] as const;
export const BROWS = ["soft", "thick", "thin", "angry", "none"] as const;
export const MOUTHS = ["smile", "grin", "neutral", "smirk", "open", "cat", "tongue"] as const;
export const FACES = ["round", "oval", "long", "wide"] as const;
export const NOSES = ["button", "small", "pointy", "none"] as const;
export const EXTRAS = ["none", "blush", "freckles", "stubble", "beard", "mustache"] as const;
export const GLASSES = ["none", "round", "square", "sun"] as const;
export const HATS = ["none", "beanie", "cap", "headphones", "cat ears"] as const;
export const TOPS = [
  "tshirt",
  "tank",
  "longsleeve",
  "hoodie",
  "jacket",
  "sweater",
  "dress",
] as const;
export const BOTTOMS = ["pants", "joggers", "shorts", "skirt"] as const;
export const SHOES = ["sneakers", "boots", "sandals", "slippers", "barefoot"] as const;

export type Body = (typeof BODIES)[number];
export type HairStyle = (typeof HAIR)[number];
export type EyeStyle = (typeof EYES)[number];
export type BrowStyle = (typeof BROWS)[number];
export type MouthStyle = (typeof MOUTHS)[number];
export type FaceShape = (typeof FACES)[number];
export type NoseStyle = (typeof NOSES)[number];
export type FaceExtra = (typeof EXTRAS)[number];
export type Glasses = (typeof GLASSES)[number];
export type Hat = (typeof HATS)[number];
export type Top = (typeof TOPS)[number];
export type Bottom = (typeof BOTTOMS)[number];
export type Shoes = (typeof SHOES)[number];

export interface AvatarLook {
  body: Body;
  /** 0.9 (short) to 1.1 (tall). */
  height: number;
  skin: string;
  hair: HairStyle;
  hairColor: string;
  face: FaceShape;
  eyes: EyeStyle;
  eyeColor: string;
  brows: BrowStyle;
  nose: NoseStyle;
  mouth: MouthStyle;
  extra: FaceExtra;
  glasses: Glasses;
  hat: Hat;
  hatColor: string;
  top: Top;
  topColor: string;
  bottom: Bottom;
  bottomColor: string;
  shoes: Shoes;
  shoeColor: string;
}

export const SKIN_TONES = [
  "#ffe0c7",
  "#f6c9a4",
  "#e8b088",
  "#c98e62",
  "#a86d45",
  "#7d4f31",
  "#5a3722",
  "#9be3c4",
];
export const HAIR_COLORS = [
  "#1f1a1c",
  "#4a2f23",
  "#8a5a3b",
  "#d9a65c",
  "#f3dd9a",
  "#b8442f",
  "#e6e6ec",
  "#ff8fc7",
  "#7c6cff",
  "#3fc1c9",
];
export const EYE_COLORS = ["#3b2a20", "#5b8cff", "#3f9a5b", "#8a6d3b", "#8f8f9e", "#b44fff"];
export const CLOTH_COLORS = [
  "#f4f1ea",
  "#2b2d42",
  "#e63946",
  "#ff9f43",
  "#ffd166",
  "#06d6a0",
  "#4fd1c5",
  "#5b8cff",
  "#8b7bff",
  "#ff7eb6",
  "#6b705c",
  "#3d5a80",
];

export const DEFAULT_LOOK: AvatarLook = {
  body: "female",
  height: 1,
  skin: "#f6c9a4",
  hair: "bob",
  hairColor: "#4a2f23",
  face: "round",
  eyes: "sparkle",
  eyeColor: "#5b8cff",
  brows: "soft",
  nose: "button",
  mouth: "smile",
  extra: "blush",
  glasses: "none",
  hat: "none",
  hatColor: "#8b7bff",
  top: "hoodie",
  topColor: "#8b7bff",
  bottom: "pants",
  bottomColor: "#2b2d42",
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
  extra: EXTRAS,
  glasses: GLASSES,
  hat: HATS,
  top: TOPS,
  bottom: BOTTOMS,
  shoes: SHOES,
} as const;

const COLOR_FIELDS = [
  "skin",
  "hairColor",
  "eyeColor",
  "hatColor",
  "topColor",
  "bottomColor",
  "shoeColor",
] as const;

const isColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** Cleans a saved look: unknown options and broken colours fall back to the defaults. */
export function normalizeLook(raw: unknown): AvatarLook {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const look: AvatarLook = { ...DEFAULT_LOOK };
  for (const [field, options] of Object.entries(CHOICES)) {
    const value = input[field];
    if ((options as readonly unknown[]).includes(value)) Object.assign(look, { [field]: value });
  }
  for (const field of COLOR_FIELDS) if (isColor(input[field])) look[field] = input[field];
  const h = Number(input.height);
  if (Number.isFinite(h)) look.height = Math.min(1.1, Math.max(0.9, h));
  return look;
}

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** A random but sensible look, for the dice button in the wardrobe. */
export function randomLook(): AvatarLook {
  const body = pick(BODIES);
  return normalizeLook({
    body,
    height: 0.94 + Math.random() * 0.12,
    skin: pick(SKIN_TONES.slice(0, 7)),
    hair: pick(HAIR),
    hairColor: pick(HAIR_COLORS),
    face: pick(FACES),
    eyes: pick(EYES),
    eyeColor: pick(EYE_COLORS),
    brows: pick(BROWS.slice(0, 3)),
    nose: pick(NOSES),
    mouth: pick(MOUTHS),
    extra: body === "male" ? pick(EXTRAS) : pick(["none", "blush", "freckles"]),
    glasses: Math.random() < 0.3 ? pick(GLASSES) : "none",
    hat: Math.random() < 0.3 ? pick(HATS) : "none",
    hatColor: pick(CLOTH_COLORS),
    top: pick(body === "male" ? TOPS.filter((t) => t !== "dress") : TOPS),
    topColor: pick(CLOTH_COLORS),
    bottom: pick(body === "male" ? BOTTOMS.filter((b) => b !== "skirt") : BOTTOMS),
    bottomColor: pick(CLOTH_COLORS),
    shoes: pick(SHOES),
    shoeColor: pick(CLOTH_COLORS),
  });
}

/** Human-friendly name for an option, e.g. "tshirt" -> "T-shirt". */
export function optionLabel(value: string): string {
  const special: Record<string, string> = { tshirt: "T-shirt", longsleeve: "Long sleeve" };
  return special[value] ?? value.charAt(0).toUpperCase() + value.slice(1);
}
