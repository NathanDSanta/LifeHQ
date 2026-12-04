/**
 * What your character looks like. Saved in settings, so it is plain data with
 * no Three.js in it. Clothes, hair and face pictures are ids from the
 * character kit (see kit.ts); colours and sliders are free.
 */
export const BODIES = ["female", "male"] as const;
/** Things you wear. Each holds a variant id from the kit, or nothing. */
export const SLOTS = [
  "hair",
  "beard",
  "top",
  "bottom",
  "shoes",
  "glasses",
  "hat",
  "earrings",
] as const;
/** Slots that can be left empty. */
export const OPTIONAL: readonly Slot[] = ["hair", "beard", "glasses", "hat", "earrings"];
export const FACE_PARTS = ["eyes", "brows", "mouth"] as const;

export type Body = (typeof BODIES)[number];
export type Slot = (typeof SLOTS)[number];
export type FacePart = (typeof FACE_PARTS)[number];

export interface AvatarLook {
  body: Body;
  /** Sliders, all 0..1 with 0.5 as average. */
  height: number;
  build: number;
  headSize: number;
  legs: number;
  arms: number;
  shoulders: number;
  hips: number;
  waist: number;
  neck: number;
  /** Female body only. */
  bust: number;
  skin: string;
  hairColor: string;
  eyeColor: string;
  lipColor: string;
  /** Variant ids by slot. A missing slot is empty. */
  outfit: Partial<Record<Slot, string>>;
  face: Record<FacePart, string>;
}

export const SLIDERS = [
  "height",
  "build",
  "headSize",
  "legs",
  "arms",
  "shoulders",
  "hips",
  "waist",
  "neck",
  "bust",
] as const;
export type Slider = (typeof SLIDERS)[number];
export const COLOR_FIELDS = ["skin", "hairColor", "eyeColor", "lipColor"] as const;
export type ColorField = (typeof COLOR_FIELDS)[number];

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
  "#1d1a1f",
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
export const LIP_COLORS = ["#ffffff", "#f0b4b0", "#e07c86", "#c0505e", "#8e3b4a", "#d9967a"];

export const DEFAULT_LOOK: AvatarLook = {
  body: "female",
  height: 0.5,
  build: 0.5,
  headSize: 0.5,
  legs: 0.5,
  arms: 0.5,
  shoulders: 0.5,
  hips: 0.5,
  waist: 0.5,
  neck: 0.5,
  bust: 0.5,
  skin: "#f3cfb3",
  hairColor: "#6a452f",
  eyeColor: "#4a2f22",
  lipColor: "#f0b4b0",
  outfit: {
    hair: "pony_tail",
    top: "green_hoodie",
    bottom: "f_jeans",
    shoes: "sneakers",
  },
  face: { eyes: "f_eyes_00", brows: "f_eyebrows_00", mouth: "f_mouth_00" },
};

const isColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length < 80;

/**
 * Cleans a saved look: broken colours and sliders fall back to the defaults.
 * Looks from the older built-in character keep their body, colours and sliders
 * and get the default clothes.
 */
export function normalizeLook(raw: unknown): AvatarLook {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const look: AvatarLook = structuredClone(DEFAULT_LOOK);
  if (BODIES.includes(input.body as Body)) look.body = input.body as Body;
  for (const field of COLOR_FIELDS) if (isColor(input[field])) look[field] = input[field];
  for (const field of SLIDERS) {
    const v = Number(input[field]);
    if (input[field] !== undefined && Number.isFinite(v)) look[field] = Math.min(1, Math.max(0, v));
  }
  const outfit = input.outfit as Record<string, unknown> | undefined;
  if (outfit && typeof outfit === "object") {
    look.outfit = {};
    for (const slot of SLOTS) if (isId(outfit[slot])) look.outfit[slot] = outfit[slot];
  } else if (look.body === "male") {
    look.outfit = { ...look.outfit, hair: "casual_hair_01", bottom: "comfortablepants" };
  }
  const face = input.face as Record<string, unknown> | undefined;
  if (face && typeof face === "object")
    for (const part of FACE_PARTS) if (isId(face[part])) look.face[part] = face[part];
  return look;
}

/** A random pick from a list. */
export const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
