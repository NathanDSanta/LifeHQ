/**
 * Folder colours as one smooth gradient. Each top-level folder takes a slice of the
 * palette's hue range, and the folders inside it share that slice, so a folder and its
 * children look related and neighbours drift gently from one colour to the next.
 * Colours are OKLCH, so every hue looks equally bright; the theme sets lightness and chroma.
 */
export type FolderPalette = "aurora" | "sunset" | "ocean" | "spectrum" | "accent" | "off";

/** A slice of hues, in degrees. The end may pass 360; it wraps round the colour wheel. */
export type HueRange = [number, number];

export const PALETTES: Record<FolderPalette, { label: string; range?: HueRange }> = {
  aurora: { label: "Aurora (violet to green)", range: [300, 150] },
  sunset: { label: "Sunset (pink to amber)", range: [345, 435] },
  ocean: { label: "Ocean (blue to teal)", range: [265, 175] },
  spectrum: { label: "Spectrum (every colour)", range: [290, 590] },
  accent: { label: "Accent colour only" },
  off: { label: "No colour" },
};

export function isPalette(value: unknown): value is FolderPalette {
  return typeof value === "string" && value in PALETTES;
}

/** The slice for the folder at `index` of `count` folders sharing `range`. */
export function childRange([from, to]: HueRange, index: number, count: number): HueRange {
  const step = (to - from) / Math.max(count, 1);
  return [from + step * index, from + step * (index + 1)];
}

/** The hue in the middle of a slice, between 0 and 360. */
export function hueOf([from, to]: HueRange): number {
  const middle = (from + to) / 2;
  return Math.round(((middle % 360) + 360) % 360);
}

/** A CSS colour for a folder with this slice, in this palette. */
export function folderColor(palette: FolderPalette, range: HueRange | null): string {
  if (palette === "off") return "var(--muted)";
  if (palette === "accent" || !range) return "var(--accent)";
  return `oklch(var(--folder-l) var(--folder-c) ${hueOf(range)})`;
}

/** The whole range of a palette, or null for the single-colour ones. */
export function paletteRange(palette: FolderPalette): HueRange | null {
  return PALETTES[palette].range ?? null;
}

/** A CSS gradient of the palette, for previews in settings. */
export function paletteGradient(palette: FolderPalette): string {
  const range = paletteRange(palette);
  if (!range) return folderColor(palette, null);
  const stops = [0, 1, 2, 3, 4].map((i) => folderColor(palette, childRange(range, i, 5)));
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

/**
 * OKLCH to an sRGB "rgb(…)" string, for the graph's canvas (canvas colour parsing of
 * oklch() is newer than the CSS one, so this keeps older WebKitGTK builds happy).
 */
export function oklchToRgb(l: number, c: number, hue: number): string {
  const h = (hue * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  const [r, g, bl] = linear.map((x) => {
    const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.max(x, 0) ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(Math.max(v, 0), 1) * 255);
  });
  return `rgb(${r}, ${g}, ${bl})`;
}
