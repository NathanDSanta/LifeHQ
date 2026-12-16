import type { GpuMode, Quality } from "./graphics";

/** A quality preset: how each frame is drawn. */
export type Preset = "light" | "balanced" | "high";

export interface PresetSettings {
  /** Highest device pixel ratio used (sharper on HiDPI screens, but more pixels). */
  maxPixelRatio: number;
  /** Fraction of the window's pixels drawn (the browser scales the picture up). */
  scale: number;
  antialias: "none" | "smaa" | "msaa";
  /** Size of the sun's shadow map; 0 = no sun shadows, soft blobs under feet instead. */
  shadowMap: number;
  /** Live shadows are redrawn every frame; the others only when something moved. */
  liveShadows: boolean;
}

export const PRESETS: Record<Preset, PresetSettings> = {
  light: { maxPixelRatio: 1, scale: 0.75, antialias: "none", shadowMap: 0, liveShadows: false },
  balanced: { maxPixelRatio: 1, scale: 1, antialias: "smaa", shadowMap: 1024, liveShadows: false },
  high: { maxPixelRatio: 2, scale: 1, antialias: "msaa", shadowMap: 2048, liveShadows: true },
};

/** Full starts on High and Eco on Balanced; Processor is always Light (it has no GPU to spare). */
export function presetFor(gpu: GpuMode, quality: Quality): Preset {
  if (gpu === "processor") return "light";
  if (quality !== "auto") return quality;
  return gpu === "full" ? "high" : "balanced";
}
