/**
 * Which pets you have and what they look like. Plain data, saved in settings.
 * Every pet is a small animated model (see public/pets/CREDITS.md): the soft
 * round ones come in a few coats, the cube ones in many animals.
 */

/** How a coat changes the model's fur colour: a new hue, and how much colour and light stay. */
export interface Tone {
  hue: number;
  rich: number;
  light: number;
}

export interface Coat {
  id: string;
  label: string;
  /** Leave out for the model's own colours. */
  tone?: Tone;
}

/** Which part of the model's picture is fur: its hue range, minus round spots that stay (eyes). */
export interface Fur {
  hue: [number, number];
  keep?: [number, number, number][];
}

export interface Kind {
  id: string;
  label: string;
  family: "plush" | "cube";
  coats: Coat[];
  fur?: Fur;
}

const OWN: Coat = { id: "own", label: "Classic" };
const coat = (id: string, label: string, hue: number, rich: number, light: number): Coat => ({
  id,
  label,
  tone: { hue, rich, light },
});
const cube = (id: string, label: string): Kind => ({ id, label, family: "cube", coats: [OWN] });

export const KINDS: Kind[] = [
  {
    id: "cat",
    label: "Kitten",
    family: "plush",
    fur: { hue: [12, 42] },
    coats: [
      { id: "own", label: "Ginger" },
      coat("grey", "Grey", 225, 0.22, 0.74),
      coat("black", "Black", 250, 0.3, 0.3),
      coat("cream", "Cream", 36, 0.4, 1.02),
      coat("white", "White", 40, 0.07, 1.06),
      coat("brown", "Brown", 24, 0.85, 0.58),
    ],
  },
  {
    id: "fox",
    label: "Fox",
    family: "plush",
    fur: {
      hue: [8, 34],
      keep: [
        [0.41, 0.258, 0.05],
        [0.586, 0.258, 0.05],
      ],
    },
    coats: [
      { id: "own", label: "Red" },
      coat("arctic", "Arctic", 210, 0.08, 1.04),
      coat("silver", "Silver", 225, 0.2, 0.5),
      coat("gold", "Golden", 40, 0.85, 1.02),
    ],
  },
  {
    id: "owl",
    label: "Owl",
    family: "plush",
    fur: {
      hue: [14, 33],
      keep: [
        [0.42, 0.254, 0.056],
        [0.584, 0.254, 0.056],
      ],
    },
    coats: [
      { id: "own", label: "Brown" },
      coat("snowy", "Snowy", 40, 0.12, 1.55),
      coat("grey", "Grey", 222, 0.35, 1),
      coat("dark", "Dark", 18, 1, 0.6),
    ],
  },
  cube("dog", "Dog"),
  cube("bunny", "Bunny"),
  cube("panda", "Panda"),
  cube("penguin", "Penguin"),
  cube("pig", "Pig"),
  cube("chick", "Chick"),
  cube("koala", "Koala"),
  cube("parrot", "Parrot"),
  cube("tiger", "Tiger"),
  cube("cow", "Cow"),
  cube("polar", "Polar bear"),
  cube("monkey", "Monkey"),
];

export interface PetLook {
  kind: string;
  coat: string;
  /** 0..1, 0.5 is the usual size. */
  size: number;
}

export const DEFAULT_PETS: PetLook[] = [{ kind: "cat", coat: "own", size: 0.5 }];
export const MAX_PETS = 4;

export const kindOf = (look: PetLook): Kind => KINDS.find((k) => k.id === look.kind) ?? KINDS[0];

export function coatOf(look: PetLook): Coat {
  const coats = kindOf(look).coats;
  return coats.find((c) => c.id === look.coat) ?? coats[0];
}

/** A new pet with the usual size. */
export const newPet = (kind: string, coat = "own"): PetLook => ({ kind, coat, size: 0.5 });

/** Pets saved by older versions had a species; the closest new animal takes its place. */
const FORMER: Record<string, string> = {
  cat: "cat",
  dog: "dog",
  bunny: "bunny",
  bird: "parrot",
  hamster: "bunny",
  snake: "fox",
  turtle: "penguin",
};

/** Cleans saved pets: unknown animals are dropped, unknown coats become the first coat. */
export function normalizePets(raw: unknown): PetLook[] {
  if (!Array.isArray(raw)) return DEFAULT_PETS.map((p) => ({ ...p }));
  return raw
    .map((p) => ({ ...p, kind: p?.kind ?? FORMER[p?.species] }))
    .filter((p) => KINDS.some((k) => k.id === p.kind))
    .slice(0, MAX_PETS)
    .map((p) => ({ kind: p.kind, coat: coatOf(p).id, size: clamp01(p.size) }));
}

function clamp01(v: unknown): number {
  const n = Number(v);
  return v === undefined || !Number.isFinite(n) ? 0.5 : Math.min(1, Math.max(0, n));
}
