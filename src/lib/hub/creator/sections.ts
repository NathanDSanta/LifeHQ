import {
  EYE_COLORS,
  FANTASY_SKINS,
  HAIR_COLORS,
  LIP_COLORS,
  SKIN_TONES,
  type Body,
  type ColorField,
  type FacePart,
  type Slider,
  type Slot,
} from "../avatar/look";

/** Where the preview camera looks. */
export type View = "full" | "head" | "face" | "torso" | "legs" | "feet";

export type Group =
  | { kind: "body"; label: string }
  | { kind: "slot"; label: string; slot: Slot; view: View }
  | { kind: "face"; label: string; part: FacePart; view: View }
  | { kind: "colors"; label: string; field: ColorField; palette: readonly string[] }
  | {
      kind: "sliders";
      label: string;
      fields: { field: Slider; low: string; high: string; only?: Body }[];
    };

export interface Section {
  id: string;
  label: string;
  icon: string;
  view: View;
  groups: Group[];
}

/** The creator's pages, from big choices to small details, like a character creator in a game. */
export const SECTIONS: Section[] = [
  {
    id: "body",
    label: "Body",
    icon: "M12 4a2 2 0 1 0 0 .1M8 22l1-9-3-4 6-1 6 1-3 4 1 9",
    view: "full",
    groups: [
      { kind: "body", label: "Body" },
      {
        kind: "sliders",
        label: "Shape",
        fields: [
          { field: "height", low: "Short", high: "Tall" },
          { field: "build", low: "Slim", high: "Broad" },
          { field: "headSize", low: "Small head", high: "Big head" },
        ],
      },
      {
        kind: "sliders",
        label: "Proportions",
        fields: [
          { field: "legs", low: "Short legs", high: "Long legs" },
          { field: "arms", low: "Short arms", high: "Long arms" },
          { field: "shoulders", low: "Narrow shoulders", high: "Wide shoulders" },
          { field: "waist", low: "Narrow waist", high: "Wide waist" },
          { field: "hips", low: "Narrow hips", high: "Wide hips" },
          { field: "neck", low: "Short neck", high: "Long neck" },
          { field: "bust", low: "Small bust", high: "Large bust", only: "female" },
        ],
      },
      { kind: "colors", label: "Skin", field: "skin", palette: [...SKIN_TONES, ...FANTASY_SKINS] },
    ],
  },
  {
    id: "face",
    label: "Face",
    icon: "M12 21a8 9 0 1 0 0-18 8 9 0 0 0 0 18zM9 10h.01M15 10h.01M9 15c1.5 1.3 4.5 1.3 6 0",
    view: "face",
    groups: [
      { kind: "face", label: "Eyes", part: "eyes", view: "face" },
      { kind: "colors", label: "Eye colour", field: "eyeColor", palette: EYE_COLORS },
      { kind: "face", label: "Eyebrows", part: "brows", view: "face" },
      { kind: "face", label: "Mouth", part: "mouth", view: "face" },
      { kind: "colors", label: "Lip colour", field: "lipColor", palette: LIP_COLORS },
    ],
  },
  {
    id: "hair",
    label: "Hair",
    icon: "M5 13c0-5 3-9 7-9s7 4 7 9c-2-3-4-4-7-4s-5 1-7 4zM5 13v5M19 13v5",
    view: "head",
    groups: [
      { kind: "slot", label: "Hairstyle", slot: "hair", view: "head" },
      { kind: "colors", label: "Hair colour", field: "hairColor", palette: HAIR_COLORS },
      { kind: "slot", label: "Facial hair", slot: "beard", view: "face" },
    ],
  },
  {
    id: "outfit",
    label: "Outfit",
    icon: "M8 3l4 3 4-3 5 4-3 4-2-1v11H8V10l-2 1-3-4z",
    view: "full",
    groups: [
      { kind: "slot", label: "Top", slot: "top", view: "torso" },
      { kind: "slot", label: "Bottom", slot: "bottom", view: "legs" },
      { kind: "slot", label: "Shoes", slot: "shoes", view: "feet" },
    ],
  },
  {
    id: "extras",
    label: "Extras",
    icon: "M12 3l2.5 6 6.5.5-5 4 1.5 6.5L12 16.5 6.5 20 8 13.5l-5-4 6.5-.5z",
    view: "head",
    groups: [
      { kind: "slot", label: "Glasses", slot: "glasses", view: "face" },
      { kind: "slot", label: "Headwear", slot: "hat", view: "head" },
      { kind: "slot", label: "Earrings", slot: "earrings", view: "head" },
    ],
  },
];
