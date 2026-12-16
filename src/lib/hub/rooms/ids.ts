import type { SlotId } from "./types";

// Plain lists of the theme and furniture ids, so settings can check a saved room
// without loading the catalog (and with it Three.js) into the 2D app.
// hub.test.ts keeps these in step with THEMES and SLOT_DEFS.

export const THEME_IDS = ["bedroom", "cabin", "tower", "pod"] as const;

export const VARIANT_IDS: Record<SlotId, readonly string[]> = {
  bed: ["blue", "frame", "double", "pink", "pink-double", "bunk", "bedroll"],
  sofa: ["blue", "yellow", "pink", "design", "armchair", "bench", "pod"],
  desk: ["office", "laptop", "study", "console", "witch", "workbench"],
  window: ["square", "wide", "arched", "round"],
  board: ["cork", "white", "string", "screen"],
  shelf: ["bookcase", "cabinet", "dresser", "wall", "crates", "lockers", "potions"],
  music: ["radio", "speakers", "tv", "wood", "console"],
  lamp: ["standing", "round", "square", "lantern", "candles", "barrel", "tube"],
  side: ["nightstand", "drawer", "books", "crate", "planet", "stool"],
  plant: ["potted", "cactus", "stool", "flowers", "xmas", "pumpkins", "crystals"],
  rug: ["oval-yellow", "oval-blue", "plain", "stripes", "stripes-blue", "round", "pink"],
};
