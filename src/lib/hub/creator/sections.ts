import {
  BODIES,
  BOTTOMS,
  BROWS,
  CLOTH_COLORS,
  EARRINGS,
  EYES,
  EYE_COLORS,
  FACES,
  FACIAL_HAIR,
  FANTASY_SKINS,
  GLASSES,
  HAIR,
  HAIR_COLORS,
  HATS,
  LIP_COLORS,
  MAKEUP,
  MAKEUP_COLORS,
  MARKS,
  MOUTHS,
  NOSES,
  SHOES,
  SKIN_TONES,
  TOPS,
  type AvatarLook,
  type Slider,
} from "../avatar/look";

/** Where the preview camera looks. */
export type View = "full" | "head" | "face" | "torso" | "legs" | "feet";

type ChoiceField = Exclude<keyof AvatarLook, Slider | ColorField>;
type ColorField =
  | "skin"
  | "hairColor"
  | "eyeColor"
  | "lipColor"
  | "makeupColor"
  | "hatColor"
  | "topColor"
  | "bottomColor"
  | "shoeColor";

export type Group =
  | { kind: "tiles"; label: string; field: ChoiceField; options: readonly string[]; view: View }
  | { kind: "colors"; label: string; field: ColorField; palette: readonly string[] }
  | { kind: "sliders"; label: string; fields: { field: Slider; low: string; high: string }[] };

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
      { kind: "tiles", label: "Body", field: "body", options: BODIES, view: "full" },
      {
        kind: "sliders",
        label: "Shape",
        fields: [
          { field: "height", low: "Short", high: "Tall" },
          { field: "build", low: "Slim", high: "Heavy" },
          { field: "headSize", low: "Small head", high: "Big head" },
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
      { kind: "tiles", label: "Face shape", field: "face", options: FACES, view: "face" },
      {
        kind: "sliders",
        label: "Structure",
        fields: [
          { field: "jaw", low: "Narrow jaw", high: "Wide jaw" },
          { field: "cheeks", low: "Flat cheeks", high: "Full cheeks" },
        ],
      },
      { kind: "tiles", label: "Nose", field: "nose", options: NOSES, view: "face" },
      {
        kind: "sliders",
        label: "Nose",
        fields: [{ field: "noseSize", low: "Small", high: "Big" }],
      },
      { kind: "tiles", label: "Mouth", field: "mouth", options: MOUTHS, view: "face" },
      {
        kind: "sliders",
        label: "Lips",
        fields: [
          { field: "mouthWidth", low: "Narrow", high: "Wide" },
          { field: "lips", low: "Thin", high: "Full" },
        ],
      },
      { kind: "colors", label: "Lip colour", field: "lipColor", palette: LIP_COLORS },
    ],
  },
  {
    id: "eyes",
    label: "Eyes",
    icon: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    view: "face",
    groups: [
      { kind: "tiles", label: "Eye shape", field: "eyes", options: EYES, view: "face" },
      { kind: "colors", label: "Eye colour", field: "eyeColor", palette: EYE_COLORS },
      {
        kind: "sliders",
        label: "Eyes",
        fields: [
          { field: "eyeSize", low: "Small", high: "Big" },
          { field: "eyeSpacing", low: "Close", high: "Wide" },
        ],
      },
      { kind: "tiles", label: "Eyebrows", field: "brows", options: BROWS, view: "face" },
      { kind: "tiles", label: "Make-up", field: "makeup", options: MAKEUP, view: "face" },
      { kind: "colors", label: "Make-up colour", field: "makeupColor", palette: MAKEUP_COLORS },
    ],
  },
  {
    id: "hair",
    label: "Hair",
    icon: "M5 13c0-5 3-9 7-9s7 4 7 9c-2-3-4-4-7-4s-5 1-7 4zM5 13v5M19 13v5",
    view: "head",
    groups: [
      { kind: "tiles", label: "Hairstyle", field: "hair", options: HAIR, view: "head" },
      { kind: "colors", label: "Hair colour", field: "hairColor", palette: HAIR_COLORS },
      {
        kind: "tiles",
        label: "Facial hair",
        field: "facialHair",
        options: FACIAL_HAIR,
        view: "face",
      },
    ],
  },
  {
    id: "outfit",
    label: "Outfit",
    icon: "M8 3l4 3 4-3 5 4-3 4-2-1v11H8V10l-2 1-3-4z",
    view: "full",
    groups: [
      { kind: "tiles", label: "Top", field: "top", options: TOPS, view: "torso" },
      { kind: "colors", label: "Top colour", field: "topColor", palette: CLOTH_COLORS },
      { kind: "tiles", label: "Bottom", field: "bottom", options: BOTTOMS, view: "legs" },
      { kind: "colors", label: "Bottom colour", field: "bottomColor", palette: CLOTH_COLORS },
      { kind: "tiles", label: "Shoes", field: "shoes", options: SHOES, view: "feet" },
      { kind: "colors", label: "Shoe colour", field: "shoeColor", palette: CLOTH_COLORS },
    ],
  },
  {
    id: "extras",
    label: "Extras",
    icon: "M12 3l2.5 6 6.5.5-5 4 1.5 6.5L12 16.5 6.5 20 8 13.5l-5-4 6.5-.5z",
    view: "head",
    groups: [
      { kind: "tiles", label: "Glasses", field: "glasses", options: GLASSES, view: "face" },
      { kind: "tiles", label: "Headwear", field: "hat", options: HATS, view: "head" },
      { kind: "colors", label: "Headwear colour", field: "hatColor", palette: CLOTH_COLORS },
      { kind: "tiles", label: "Earrings", field: "earrings", options: EARRINGS, view: "head" },
      { kind: "tiles", label: "Marks", field: "marks", options: MARKS, view: "face" },
    ],
  },
];
