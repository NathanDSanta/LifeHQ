/**
 * Which pets you have and what they look like. Plain data, saved in settings.
 * Each species has a few styles (coat colours and patterns, or breeds for dogs).
 */
export const SPECIES = ["cat", "dog", "snake", "hamster", "bunny", "bird", "turtle"] as const;
export type Species = (typeof SPECIES)[number];

export type Pattern = "solid" | "stripes" | "spots" | "patches" | "bands";

export interface PetStyle {
  id: string;
  label: string;
  base: string;
  accent: string;
  belly: string;
  eye: string;
  pattern: Pattern;
  /** Darker ears, paws, tail and face, like a Siamese cat. */
  points?: boolean;
  /** Dog and bunny breeds differ in shape too. */
  ears?: "pointy" | "floppy" | "long";
  legs?: "short" | "normal" | "long";
  tail?: "curl" | "straight" | "stub" | "fluffy";
  snout?: number;
  /** Birds: head and wing colours. */
  head?: string;
  wing?: string;
}

export interface PetLook {
  species: Species;
  style: string;
  /** 0..1, 0.5 is the usual size. */
  size: number;
  /** "none" or a hex colour. */
  collar: string;
}

export const COLLAR_COLORS = ["#e63946", "#5b8cff", "#ffd166", "#06d6a0", "#ff7eb6", "#15151b"];

/** Only furry four-legged pets wear a collar. */
export const wearsCollar = (s: Species) => s !== "snake" && s !== "bird" && s !== "turtle";

const cat = (
  id: string,
  label: string,
  base: string,
  accent: string,
  belly: string,
  eye: string,
  pattern: Pattern = "solid",
  points = false,
): PetStyle => ({
  id,
  label,
  base,
  accent,
  belly,
  eye,
  pattern,
  points,
  ears: "pointy",
  tail: "straight",
});

export const STYLES: Record<Species, PetStyle[]> = {
  cat: [
    cat("orange", "Orange tabby", "#e8913a", "#b45c1c", "#f7d9b0", "#7cc242", "stripes"),
    cat("black", "Black", "#26252b", "#141317", "#26252b", "#f2c230"),
    cat("white", "White", "#f6f4f0", "#dcd8d0", "#ffffff", "#4aa3ff"),
    cat("grey", "Grey tabby", "#8d8e98", "#5b5c66", "#d9d9df", "#e0b93a", "stripes"),
    cat("siamese", "Siamese", "#f1e3cc", "#5a4035", "#f8efe0", "#4aa3ff", "solid", true),
    cat("calico", "Calico", "#f8f3ea", "#e08a3c", "#ffffff", "#7cc242", "patches"),
    cat("tuxedo", "Tuxedo", "#232228", "#232228", "#ffffff", "#7cc242"),
  ],
  dog: [
    {
      id: "shiba",
      label: "Shiba Inu",
      base: "#d9893f",
      accent: "#b86a2a",
      belly: "#f7e6cf",
      eye: "#2a1d1a",
      pattern: "solid",
      ears: "pointy",
      legs: "normal",
      tail: "curl",
      snout: 1,
    },
    {
      id: "husky",
      label: "Husky",
      base: "#7b8494",
      accent: "#4b525e",
      belly: "#f4f4f6",
      eye: "#5ab4ff",
      pattern: "solid",
      ears: "pointy",
      legs: "long",
      tail: "fluffy",
      snout: 1.1,
    },
    {
      id: "golden",
      label: "Golden retriever",
      base: "#e0b062",
      accent: "#c4923f",
      belly: "#f1d29a",
      eye: "#2a1d1a",
      pattern: "solid",
      ears: "floppy",
      legs: "long",
      tail: "fluffy",
      snout: 1.2,
    },
    {
      id: "corgi",
      label: "Corgi",
      base: "#e39b4f",
      accent: "#c27a33",
      belly: "#ffffff",
      eye: "#2a1d1a",
      pattern: "solid",
      ears: "pointy",
      legs: "short",
      tail: "stub",
      snout: 1,
    },
    {
      id: "pug",
      label: "Pug",
      base: "#e0c9a0",
      accent: "#2b2622",
      belly: "#ead8b6",
      eye: "#2a1d1a",
      pattern: "solid",
      points: true,
      ears: "floppy",
      legs: "short",
      tail: "curl",
      snout: 0.4,
    },
    {
      id: "dalmatian",
      label: "Dalmatian",
      base: "#f8f8f6",
      accent: "#1d1d22",
      belly: "#ffffff",
      eye: "#2a1d1a",
      pattern: "spots",
      ears: "floppy",
      legs: "long",
      tail: "straight",
      snout: 1.2,
    },
    {
      id: "lab",
      label: "Black lab",
      base: "#2a2a2e",
      accent: "#1a1a1d",
      belly: "#2a2a2e",
      eye: "#6b3f1d",
      pattern: "solid",
      ears: "floppy",
      legs: "long",
      tail: "straight",
      snout: 1.2,
    },
  ],
  snake: [
    {
      id: "green",
      label: "Green tree",
      base: "#46b04a",
      accent: "#2f7d32",
      belly: "#d4ec9c",
      eye: "#f2c230",
      pattern: "solid",
    },
    {
      id: "corn",
      label: "Corn snake",
      base: "#e8743b",
      accent: "#b83226",
      belly: "#f6e1c3",
      eye: "#2a1d1a",
      pattern: "bands",
    },
    {
      id: "python",
      label: "Ball python",
      base: "#6d4c2f",
      accent: "#c9a56b",
      belly: "#efe1c4",
      eye: "#2a1d1a",
      pattern: "spots",
    },
    {
      id: "albino",
      label: "Albino",
      base: "#fff4cf",
      accent: "#ffcf4d",
      belly: "#ffffff",
      eye: "#e53950",
      pattern: "bands",
    },
    {
      id: "blue",
      label: "Blue racer",
      base: "#3f6fd8",
      accent: "#274a9e",
      belly: "#cfe0ff",
      eye: "#2a1d1a",
      pattern: "solid",
    },
  ],
  hamster: [
    {
      id: "golden",
      label: "Golden",
      base: "#e3a857",
      accent: "#c4873a",
      belly: "#fbf1e0",
      eye: "#1a1414",
      pattern: "solid",
    },
    {
      id: "white",
      label: "White",
      base: "#f8f4ec",
      accent: "#e8dfd0",
      belly: "#ffffff",
      eye: "#d94a5a",
      pattern: "solid",
    },
    {
      id: "grey",
      label: "Grey",
      base: "#9e9ea6",
      accent: "#77777f",
      belly: "#e8e8ee",
      eye: "#1a1414",
      pattern: "solid",
    },
    {
      id: "panda",
      label: "Panda",
      base: "#f8f8f6",
      accent: "#222226",
      belly: "#ffffff",
      eye: "#1a1414",
      pattern: "patches",
    },
    {
      id: "cream",
      label: "Cream",
      base: "#f3dcb0",
      accent: "#e1c08a",
      belly: "#fff8ea",
      eye: "#1a1414",
      pattern: "solid",
    },
  ],
  bunny: [
    {
      id: "white",
      label: "White",
      base: "#f7f7f7",
      accent: "#ffc4cf",
      belly: "#ffffff",
      eye: "#d94a5a",
      pattern: "solid",
      ears: "long",
    },
    {
      id: "brown",
      label: "Brown",
      base: "#8d6748",
      accent: "#6d4c33",
      belly: "#e8d6c2",
      eye: "#1a1414",
      pattern: "solid",
      ears: "long",
    },
    {
      id: "grey",
      label: "Grey",
      base: "#9aa0a6",
      accent: "#6f757b",
      belly: "#e8eaed",
      eye: "#1a1414",
      pattern: "solid",
      ears: "long",
    },
    {
      id: "lop",
      label: "Lop",
      base: "#d8b58a",
      accent: "#b48d60",
      belly: "#f4e6d4",
      eye: "#1a1414",
      pattern: "solid",
      ears: "floppy",
    },
    {
      id: "dutch",
      label: "Dutch",
      base: "#f7f7f7",
      accent: "#2a2a2e",
      belly: "#ffffff",
      eye: "#1a1414",
      pattern: "patches",
      ears: "long",
    },
  ],
  bird: [
    {
      id: "budgie-green",
      label: "Green budgie",
      base: "#7ed957",
      accent: "#f7e14b",
      head: "#f7e14b",
      wing: "#3c8a2a",
      belly: "#a6e88a",
      eye: "#1a1414",
      pattern: "solid",
    },
    {
      id: "budgie-blue",
      label: "Blue budgie",
      base: "#5ab4ff",
      accent: "#ffffff",
      head: "#ffffff",
      wing: "#2f6fe0",
      belly: "#8fcdff",
      eye: "#1a1414",
      pattern: "solid",
    },
    {
      id: "cockatiel",
      label: "Cockatiel",
      base: "#b0b0b6",
      accent: "#ff9d3b",
      head: "#f7e14b",
      wing: "#8c8c92",
      belly: "#c9c9ce",
      eye: "#1a1414",
      pattern: "solid",
    },
    {
      id: "parrot",
      label: "Red parrot",
      base: "#e53935",
      accent: "#ffd93b",
      head: "#e53935",
      wing: "#2f6fe0",
      belly: "#ff6f5a",
      eye: "#1a1414",
      pattern: "solid",
    },
    {
      id: "canary",
      label: "Canary",
      base: "#ffd93b",
      accent: "#ff9d3b",
      head: "#ffd93b",
      wing: "#f2b70f",
      belly: "#ffe680",
      eye: "#1a1414",
      pattern: "solid",
    },
  ],
  turtle: [
    {
      id: "green",
      label: "Green",
      base: "#7e9b4e",
      accent: "#4e6b2e",
      belly: "#d8d08a",
      eye: "#1a1414",
      pattern: "patches",
    },
    {
      id: "box",
      label: "Box turtle",
      base: "#8d7a55",
      accent: "#5d4630",
      belly: "#e3c35c",
      eye: "#b84a2a",
      pattern: "spots",
    },
  ],
};

export const DEFAULT_PETS: PetLook[] = [
  { species: "cat", style: "orange", size: 0.5, collar: "none" },
];
export const MAX_PETS = 4;

export function styleOf(look: PetLook): PetStyle {
  const styles = STYLES[look.species] ?? STYLES.cat;
  return styles.find((s) => s.id === look.style) ?? styles[0];
}

/** Cleans saved pets: unknown species are dropped, unknown styles become the first style. */
export function normalizePets(raw: unknown): PetLook[] {
  if (!Array.isArray(raw)) return DEFAULT_PETS.map((p) => ({ ...p }));
  return raw
    .filter((p): p is PetLook => !!p && SPECIES.includes((p as PetLook).species))
    .slice(0, MAX_PETS)
    .map((p) => ({
      species: p.species,
      style: styleOf(p).id,
      size: clamp01(p.size),
      collar: /^#[0-9a-f]{6}$/i.test(String(p.collar)) ? p.collar : "none",
    }));
}

/** A new pet with the usual size and no collar. */
export const newPet = (species: Species, style = STYLES[species][0].id): PetLook => ({
  species,
  style,
  size: 0.5,
  collar: "none",
});

function clamp01(v: unknown): number {
  const n = Number(v);
  return v === undefined || !Number.isFinite(n) ? 0.5 : Math.min(1, Math.max(0, n));
}

export function speciesLabel(s: Species): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
