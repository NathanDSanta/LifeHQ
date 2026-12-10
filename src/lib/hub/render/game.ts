import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { isTauri } from "../../fs/tauriStore";
import type { HubGraphics } from "./graphics";

/**
 * The game guard: the desktop app looks for a running game (GameMode, Steam,
 * or a full-screen app on Windows) and tells the hub's windows. They then do
 * what the graphics settings say under "While a game runs".
 */
export const GAME_EVENT = "lifehq://hub/game";

/** Whether a game runs right now (never in the browser preview). */
export async function loadGame(): Promise<boolean> {
  if (!isTauri()) return false;
  return invoke<boolean>("hub_game_get").catch(() => false);
}

export async function onGameChanged(handler: (running: boolean) => void): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<boolean>(GAME_EVENT, (e) => handler(e.payload === true));
}

/** How the hub draws now: the settings to use, and whether to stop drawing. */
export function duringGame(
  graphics: HubGraphics,
  game: boolean,
): { graphics: HubGraphics; hold: boolean } {
  if (!game || graphics.gpu === "off") return { graphics, hold: false };
  if (graphics.onGame === "pause") return { graphics, hold: true };
  if (graphics.onGame === "light")
    return { graphics: { ...graphics, gpu: "processor" }, hold: false };
  return { graphics, hold: false };
}
