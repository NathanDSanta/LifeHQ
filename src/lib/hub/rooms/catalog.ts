import { makeBoard } from "./boards";
import { cylinder, glow } from "./shapes";
import type { SeatSpot, SlotDef, SlotId, Variant } from "./types";
import { makeWindow } from "./windows";

/**
 * Every piece of furniture you can put in a slot. Positions are in metres,
 * relative to the slot: x along the wall, y up, z out into the room.
 */

const HALF = Math.PI / 2;
const BACK = Math.PI;
const SOFA: SeatSpot = { y: 0.34, z: 0.12, lie: { y: 0.36, turn: HALF, x: -0.14, z: 0.1 } };
const BED: SeatSpot = { y: 0.38, z: 0.2, start: "lie", lie: { y: 0.4, turn: 0, z: -0.02 } };
const WARM = "#ffd3a1";

const bed: Variant[] = [
  { id: "blue", name: "Blue bed", parts: [{ m: "kk-bed_single_A" }], seat: BED },
  { id: "frame", name: "Wooden bed", parts: [{ m: "kk-bed_single_B" }], seat: BED },
  { id: "double", name: "Double bed", parts: [{ m: "kk-bed_double_A" }], seat: BED },
  { id: "pink", name: "Pink bed", parts: [{ m: "kf-bedSingle" }], seat: BED },
  { id: "pink-double", name: "Pink double bed", parts: [{ m: "kf-bedDouble" }], seat: BED },
  {
    id: "bunk",
    name: "Pod bunk",
    parts: [{ m: "ks-bed-single", s: 1.15 }],
    seat: { y: 0.6, z: 0.2, start: "lie", lie: { y: 0.62, turn: 0, z: 0.15 } },
  },
  {
    id: "bedroll",
    name: "Bedroll",
    parts: [{ m: "kv-bedroll", s: 1.8 }],
    seat: { y: 0.2, start: "lie", lie: { y: 0.24, turn: 0, z: 0.1 } },
  },
];

const sofa: Variant[] = [
  { id: "blue", name: "Blue couch", parts: [{ m: "kk-couch" }], seat: SOFA },
  { id: "yellow", name: "Yellow couch", parts: [{ m: "kk-couch_pillows" }], seat: SOFA },
  { id: "pink", name: "Pink sofa", parts: [{ m: "kf-loungeSofa" }], seat: SOFA },
  { id: "design", name: "Designer sofa", parts: [{ m: "kf-loungeDesignSofa" }], seat: SOFA },
  {
    id: "armchair",
    name: "Armchair and table",
    parts: [
      { m: "kk-armchair_pillows", at: [-0.35, 0, 0] },
      { m: "kk-table_small", at: [0.65, 0, 0.05], s: 0.7 },
      { m: "kf-plantSmall2", at: [0.65, 0.43, 0.05] },
    ],
    seat: { y: 0.34, z: 0.12 },
  },
  {
    id: "bench",
    name: "Bench with a cushion",
    parts: [
      { m: "kg-bench", s: 1.55 },
      { m: "kk-pillow_A", at: [-0.45, 0.42, 0.05], turn: 0.3 },
    ],
    seat: { y: 0.4, z: 0.05, lie: { y: 0.42, turn: HALF } },
  },
  {
    id: "pod",
    name: "Pilot seats",
    parts: [
      { m: "ks-chair-armrest-headrest", at: [-0.5, 0, 0] },
      { m: "ks-chair-armrest-headrest", at: [0.5, 0, 0] },
    ],
    seat: { y: 0.4, z: 0.05 },
  },
];

const desk: Variant[] = [
  {
    id: "office",
    name: "Computer desk",
    parts: [
      { m: "kf-desk" },
      { m: "kf-computerScreen", at: [0, 0.68, -0.12] },
      { m: "kf-computerKeyboard", at: [-0.05, 0.68, 0.14] },
      { m: "kf-computerMouse", at: [0.38, 0.68, 0.14] },
      { m: "kf-chairDesk", at: [0, 0, 0.7], turn: BACK },
    ],
  },
  {
    id: "laptop",
    name: "Laptop desk",
    parts: [
      { m: "kf-desk" },
      { m: "kf-laptop", at: [-0.05, 0.68, 0.02] },
      { m: "kf-plantSmall2", at: [0.48, 0.68, -0.12] },
      { m: "kf-books", at: [-0.45, 0.68, -0.1], turn: 0.3 },
      { m: "kk-chair_A", at: [0, 0, 0.72], turn: BACK },
    ],
  },
  {
    id: "study",
    name: "Study table",
    parts: [
      { m: "kf-sideTableDrawers", s: 1.25 },
      { m: "kk-lamp_table", at: [-0.42, 0.85, -0.05], s: 0.45 },
      { m: "kk-book_set", at: [0.3, 0.85, -0.05], s: 0.8 },
      { m: "kk-chair_B", at: [0, 0, 0.7], turn: BACK },
    ],
    glow: { color: WARM, y: 1.2, power: 0.6 },
  },
  {
    id: "console",
    name: "Pod console",
    parts: [{ m: "ks-computer-wide" }, { m: "ks-chair-cushion", at: [0, 0, 0.85], turn: BACK }],
    glow: { color: "#ffd27a", y: 0.9, power: 0.5 },
  },
  {
    id: "witch",
    name: "Spell table",
    parts: [
      { m: "kg-altar-wood" },
      { m: "kg-candle-multiple", at: [-0.4, 0.65, 0] },
      { m: "kg-detail-chalice", at: [0.38, 0.65, 0.05] },
      { m: "kk-book_set", at: [0, 0.65, -0.05], s: 0.7 },
      { m: "kt-stall-stool", at: [0, 0, 0.8], s: 1.6 },
    ],
    glow: { color: "#ff9a50", y: 1, power: 0.7 },
  },
  {
    id: "workbench",
    name: "Workbench",
    parts: [
      { m: "kv-workbench", s: 1.5 },
      { m: "kt-stall-stool", at: [0, 0, 0.75], s: 1.6 },
    ],
  },
];

const shelf: Variant[] = [
  {
    id: "bookcase",
    name: "Bookcases",
    parts: [
      { m: "kf-bookcaseOpen", at: [-0.37, 0, 0] },
      { m: "kf-bookcaseOpen", at: [0.37, 0, 0] },
      { m: "kf-plantSmall1", at: [-0.37, 1.58, 0] },
      { m: "kf-books", at: [0.37, 1.58, 0] },
    ],
  },
  {
    id: "cabinet",
    name: "Cabinet",
    parts: [
      { m: "kf-bookcaseClosedWide", s: 0.85 },
      { m: "kf-plantSmall3", at: [0.3, 1.21, 0] },
    ],
  },
  { id: "dresser", name: "Dresser", parts: [{ m: "kk-cabinet_medium_decorated" }] },
  {
    id: "wall",
    name: "Wall shelves",
    parts: [
      { m: "kk-shelf_B_large_decorated", at: [0, 1.25, -0.08] },
      { m: "kk-shelf_B_small_decorated", at: [-0.2, 0.55, -0.08] },
    ],
  },
  {
    id: "crates",
    name: "Chest and barrel",
    parts: [
      { m: "kv-chest", at: [-0.3, 0, 0], s: 1.3 },
      { m: "kv-barrel", at: [0.38, 0, -0.05], s: 1.3 },
      { m: "kv-bucket", at: [0.35, 0, 0.42] },
    ],
  },
  {
    id: "lockers",
    name: "Supply drums",
    parts: [
      { m: "ks-container-tall", at: [-0.4, 0, 0], s: 0.85 },
      { m: "ks-container", at: [0.4, 0, 0], s: 0.8 },
    ],
  },
  {
    id: "potions",
    name: "Potion shelf",
    parts: [
      { m: "kk-cabinet_small", at: [0, 0, 0] },
      { m: "kv-bottle", at: [-0.18, 0.62, 0], s: 1.2 },
      { m: "kv-bottle", at: [0.02, 0.62, 0.08] },
      { m: "kg-detail-bowl", at: [0.2, 0.62, -0.05], s: 0.8 },
      { m: "kk-shelf_B_small_decorated", at: [0, 1.25, -0.2] },
    ],
  },
];

const music: Variant[] = [
  {
    id: "radio",
    name: "Radio",
    parts: [{ m: "kf-sideTable" }, { m: "kf-radio", at: [0, 0.68, 0] }],
  },
  {
    id: "speakers",
    name: "Speakers",
    parts: [
      { m: "kf-bookcaseOpenLow" },
      { m: "kf-radio", at: [0, 0.72, 0] },
      { m: "kf-speaker", at: [-0.55, 0, 0] },
      { m: "kf-speaker", at: [0.55, 0, 0] },
    ],
  },
  {
    id: "tv",
    name: "Old TV",
    parts: [
      { m: "kk-cabinet_small", s: 1.2 },
      { m: "kf-televisionVintage", at: [0, 0.74, 0] },
    ],
  },
  {
    id: "wood",
    name: "Radio on a stool",
    parts: [
      { m: "kt-stall-stool", s: 2.2 },
      { m: "kf-radio", at: [0, 0.5, 0] },
    ],
  },
  { id: "console", name: "Sound console", parts: [{ m: "ks-computer-system", s: 0.75 }] },
];

const lamp: Variant[] = [
  {
    id: "standing",
    name: "Standing lamp",
    parts: [{ m: "kk-lamp_standing" }],
    glow: { color: WARM, y: 1.3 },
  },
  {
    id: "round",
    name: "Floor lamp",
    parts: [{ m: "kf-lampRoundFloor" }],
    glow: { color: WARM, y: 1.4 },
  },
  {
    id: "square",
    name: "Paper lamp",
    parts: [{ m: "kf-lampSquareFloor" }],
    glow: { color: "#ffe6c4", y: 1.2 },
  },
  {
    id: "lantern",
    name: "Street lantern",
    parts: [{ m: "kt-lantern" }],
    glow: { color: "#ffb86b", y: 1.4 },
  },
  {
    id: "candles",
    name: "Candles",
    parts: [
      { m: "kt-stall-stool", s: 1.6 },
      { m: "kg-candle-multiple", at: [0, 0.37, 0] },
    ],
    glow: { color: "#ff9a50", y: 0.8 },
  },
  {
    id: "barrel",
    name: "Lantern on a barrel",
    parts: [
      { m: "kv-barrel", s: 1.2 },
      { m: "kg-lantern-candle", at: [0, 0.73, 0] },
    ],
    glow: { color: "#ffb86b", y: 1.1 },
  },
  {
    id: "tube",
    name: "Light tube",
    make: () => ({ object: cylinder(0.06, 1.5, glow("#7fe9ff", 1.8), 0, 0.1, 0, 12) }),
    glow: { color: "#7fe9ff", y: 1 },
  },
];

const side: Variant[] = [
  { id: "nightstand", name: "Nightstand", parts: [{ m: "kk-cabinet_small_decorated", s: 0.8 }] },
  {
    id: "drawer",
    name: "Drawer with a lamp",
    parts: [
      { m: "kf-cabinetBedDrawerTable" },
      { m: "kf-lampRoundTable", at: [0, 0.47, 0], s: 0.7 },
    ],
    glow: { color: WARM, y: 0.8, power: 0.5 },
  },
  {
    id: "books",
    name: "Table with books",
    parts: [
      { m: "kk-table_small", s: 0.8 },
      { m: "kk-book_set", at: [0, 0.5, 0], s: 0.8 },
    ],
  },
  {
    id: "crate",
    name: "Crate",
    parts: [
      { m: "kv-box-large", turn: HALF },
      { m: "kv-bottle", at: [0.2, 0.45, 0] },
    ],
  },
  { id: "planet", name: "Planet display", parts: [{ m: "ks-table-display-planet" }] },
  {
    id: "stool",
    name: "Stool with a cup",
    parts: [
      { m: "kt-stall-stool", s: 1.7 },
      { m: "kg-detail-chalice", at: [0, 0.39, 0], s: 0.8 },
    ],
  },
];

const plant: Variant[] = [
  { id: "potted", name: "Tall plant", parts: [{ m: "kf-pottedPlant" }] },
  { id: "cactus", name: "Cactus", parts: [{ m: "kk-cactus_medium_A" }] },
  {
    id: "stool",
    name: "Little cactus on a stool",
    parts: [{ m: "kk-chair_stool" }, { m: "kk-cactus_small_A", at: [0, 0.31, 0] }],
  },
  {
    id: "flowers",
    name: "Flower pot",
    parts: [
      { m: "kn-pot_large" },
      { m: "kn-flower_redA", at: [-0.15, 0.2, 0], s: 1.3 },
      { m: "kn-flower_yellowA", at: [0.15, 0.2, 0.05], s: 1.3 },
      { m: "kn-flower_purpleA", at: [0, 0.2, -0.12], s: 1.3 },
    ],
  },
  {
    id: "xmas",
    name: "Christmas tree (winter)",
    parts: [
      { m: "kh-tree-decorated", s: 0.8 },
      { m: "kh-present-a-cube", at: [0.5, 0, 0.35], s: 0.5 },
      { m: "kh-present-b-round", at: [-0.3, 0, 0.5], s: 0.45 },
    ],
  },
  {
    id: "pumpkins",
    name: "Pumpkins (autumn)",
    parts: [
      { m: "kg-pumpkin-carved", at: [-0.1, 0, 0] },
      { m: "kg-pumpkin", at: [0.3, 0, 0.25], s: 0.65 },
    ],
  },
  { id: "crystals", name: "Crystal garden", parts: [{ m: "kp-rock_crystals", s: 0.6 }] },
];

const rug: Variant[] = [
  { id: "oval-yellow", name: "Yellow oval rug", parts: [{ m: "kk-rug_oval_A", s: 1.25 }] },
  { id: "oval-blue", name: "Blue oval rug", parts: [{ m: "kk-rug_oval_B", s: 1.25 }] },
  { id: "plain", name: "Plain rug", parts: [{ m: "kk-rug_rectangle_A", s: 1.2 }] },
  { id: "stripes", name: "Striped rug", parts: [{ m: "kk-rug_rectangle_stripes_A", s: 1.2 }] },
  {
    id: "stripes-blue",
    name: "Blue striped rug",
    parts: [{ m: "kk-rug_rectangle_stripes_B", s: 1.2 }],
  },
  { id: "round", name: "Round pink rug", parts: [{ m: "kf-rugRound", s: 1.2 }] },
  { id: "pink", name: "Pink rug", parts: [{ m: "kf-rugRectangle", s: 0.8 }] },
];

const window: Variant[] = [
  { id: "square", name: "Square window", make: (t) => makeWindow("square", t.space) },
  { id: "wide", name: "Wide window", make: (t) => makeWindow("wide", t.space) },
  { id: "arched", name: "Arched window", make: (t) => makeWindow("arched", t.space) },
  { id: "round", name: "Porthole", make: (t) => makeWindow("round", t.space, "#c9d2de") },
];

const board: Variant[] = [
  { id: "cork", name: "Cork board", make: () => makeBoard("cork") },
  { id: "white", name: "White board", make: () => makeBoard("white") },
  { id: "string", name: "Photo string", make: () => makeBoard("string") },
  { id: "screen", name: "Wall screen", make: () => makeBoard("screen") },
];

export const SLOT_DEFS: SlotDef[] = [
  { id: "bed", name: "Bed", action: "seat", label: "Bed", variants: bed },
  { id: "sofa", name: "Sofa", action: "seat", label: "Sofa", variants: sofa },
  { id: "desk", name: "Desk", action: "diary", label: "Desk", variants: desk },
  { id: "window", name: "Window", action: "calendar", label: "Window", variants: window },
  { id: "board", name: "Picture board", action: "board", label: "Picture board", variants: board },
  { id: "shelf", name: "Shelf", action: "notes", label: "Notes on the shelf", variants: shelf },
  { id: "music", name: "Music", action: "music", label: "Music", variants: music },
  { id: "lamp", name: "Lamp", action: "settings", label: "Lamp (settings)", variants: lamp },
  { id: "side", name: "Side table", action: "tasks", label: "Tasks", variants: side },
  { id: "plant", name: "Plant", action: null, label: "", variants: plant },
  { id: "rug", name: "Rug", action: null, label: "", flat: true, variants: rug },
];

export function slotDef(id: SlotId): SlotDef {
  return SLOT_DEFS.find((s) => s.id === id)!;
}

/** The chosen piece for a slot, or the fallback (then the first) if the id is unknown. */
export function variantFor(slot: SlotId, id: string | undefined, fallback: string): Variant {
  const { variants } = slotDef(slot);
  return (
    variants.find((v) => v.id === id) ?? variants.find((v) => v.id === fallback) ?? variants[0]
  );
}
