import type { Group, Object3D } from "three";
import type { SkyView } from "../sky/skyView";
import type { HubAction } from "../tags";

/**
 * A room is a theme (bedroom, cabin, witch tower, space pod) with fixed places
 * for furniture. Each place ("slot") has several pieces to choose from.
 */
export const SLOTS = [
  "bed",
  "sofa",
  "desk",
  "window",
  "board",
  "shelf",
  "music",
  "lamp",
  "side",
  "plant",
  "rug",
] as const;
export type SlotId = (typeof SLOTS)[number];

/** What you saved: the theme and the piece picked for each slot (missing: the theme's own). */
export interface RoomChoice {
  theme: string;
  picks: Partial<Record<SlotId, string>>;
}

/** Where a slot is: on the floor (or at height y on a wall), turned so its front faces `turn`. */
export interface Anchor {
  x: number;
  z: number;
  y?: number;
  /** Radians around the up axis; 0 faces +z. */
  turn: number;
}

/** One model of a piece, placed relative to the slot. */
export interface Part {
  /** Model file name without .glb, e.g. "kk-couch". */
  m: string;
  at?: [number, number, number];
  turn?: number;
  /** Extra scale on top of the pack's own. */
  s?: number;
}

/** Where the character sits and lies on a seat, relative to the slot. */
export interface SeatSpot {
  /** Height of the cushion. */
  y: number;
  /** How far in front of the slot's middle you sit. */
  z?: number;
  /** Beds: lie down straight away. */
  start?: "lie";
  /** Lying down: mattress height and which way the head points (0: to the back). */
  lie?: { y: number; turn: number; x?: number; z?: number };
}

/** A warm lamp light above the slot. */
export interface Glow {
  color: string;
  y: number;
  power?: number;
}

/** One choice for a slot. */
export interface Variant {
  id: string;
  name: string;
  parts?: Part[];
  /** Pieces made of simple shapes instead of (or on top of) models. */
  make?: (theme: Theme) => Made;
  seat?: SeatSpot;
  glow?: Glow;
}

export interface Made {
  object: Object3D;
  sky?: SkyView;
  update?: (time: number) => void;
}

export interface SlotDef {
  id: SlotId;
  name: string;
  /** What using the piece does; null for decoration. */
  action: HubAction | null;
  label: string;
  /** Flat things you can walk over. */
  flat?: boolean;
  variants: Variant[];
}

export interface Scenery {
  /** The room itself: floor, walls, built-in lights. */
  shell: Group;
  /** What is around the room; hidden in the desktop overlay. */
  exterior: Group;
  update?: (time: number) => void;
}

export interface Theme {
  id: string;
  name: string;
  description: string;
  /** Highlight colour for the hub's buttons and pop-ups. */
  accent: string;
  /** Tint of the room's light. */
  light: string;
  /** In space: windows show stars instead of the weather. */
  space?: boolean;
  /** What is behind everything: a CSS background for the hub window. */
  backdrop: string;
  anchors: Record<SlotId, Anchor>;
  defaults: Record<SlotId, string>;
  build: () => Promise<Scenery>;
}

export interface BuiltRoom {
  root: Group;
  /** Scenery around the room, for the hub window only. */
  exterior?: Object3D;
  /** Called every frame, for things like a flickering fire. */
  update?: (time: number) => void;
  /** Windows that show the sky outside, following the time of day and the weather. */
  skies?: SkyView[];
}
