import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { isTauri } from "../../fs/tauriStore";

/**
 * How much the hub may use the graphics card on this computer. Saved by the
 * desktop app in its config folder (not the vault: each computer has its own card).
 */
export type GpuMode = "full" | "eco" | "processor" | "off";
/** How pretty each frame is. Auto follows the GPU mode. */
export type Quality = "auto" | "light" | "balanced" | "high";
/** What the hub does while a game runs: stop drawing, draw like Processor (20 fps, Light), or nothing. */
export type GameAction = "pause" | "light" | "keep";

export interface HubGraphics {
  gpu: GpuMode;
  quality: Quality;
  onGame: GameAction;
}

export const GPU_MODES: GpuMode[] = ["full", "eco", "processor", "off"];
export const QUALITIES: Quality[] = ["auto", "light", "balanced", "high"];
export const GAME_ACTIONS: GameAction[] = ["pause", "light", "keep"];

export const DEFAULT_GRAPHICS: HubGraphics = { gpu: "eco", quality: "auto", onGame: "pause" };

export const EVENT = "lifehq://hub-graphics";
const LOCAL_KEY = "lifehq.hubGraphics";

function pick<T extends string>(value: unknown, allowed: T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Fills anything missing or unknown with the defaults, one field at a time. */
export function normalizeGraphics(saved: unknown): HubGraphics {
  const raw = (saved ?? {}) as Partial<Record<keyof HubGraphics, unknown>>;
  return {
    gpu: pick(raw.gpu, GPU_MODES, DEFAULT_GRAPHICS.gpu),
    quality: pick(raw.quality, QUALITIES, DEFAULT_GRAPHICS.quality),
    onGame: pick(raw.onGame, GAME_ACTIONS, DEFAULT_GRAPHICS.onGame),
  };
}

export async function loadGraphics(): Promise<HubGraphics> {
  if (isTauri()) return normalizeGraphics(await invoke("hub_graphics_get"));
  try {
    return normalizeGraphics(JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "null"));
  } catch {
    return { ...DEFAULT_GRAPHICS };
  }
}

/** Saves the settings; every window (and the tray menu) follows. */
export async function saveGraphics(graphics: HubGraphics): Promise<void> {
  if (isTauri()) return invoke("hub_graphics_set", { graphics });
  // Browser preview: keep it in this browser and tell this page.
  localStorage.setItem(LOCAL_KEY, JSON.stringify(graphics));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: graphics }));
}

export async function onGraphicsChanged(handler: (g: HubGraphics) => void): Promise<() => void> {
  if (isTauri()) return listen(EVENT, (e) => handler(normalizeGraphics(e.payload)));
  const onLocal = (e: Event) => handler(normalizeGraphics((e as CustomEvent).detail));
  window.addEventListener(EVENT, onLocal);
  return () => window.removeEventListener(EVENT, onLocal);
}
