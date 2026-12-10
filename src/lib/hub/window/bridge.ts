import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";
import { isTauri } from "../../fs/tauriStore";

/**
 * The hub runs in its own window. These events connect it to the main app
 * window: opening notes and views there, sharing what music plays (the player
 * lives in the main window), and telling it when the hub changed the vault.
 * The hub window lives in a second process; the app passes these events across
 * (the lists are `TO_HUB` and `TO_APP` in lifehq-core's hub/relay.rs).
 */
export const EVENTS = {
  open: "lifehq://hub/open",
  vaultChanged: "lifehq://hub/vault-changed",
  musicState: "lifehq://hub/music-state",
  musicControl: "lifehq://hub/music-control",
  musicAsk: "lifehq://hub/music-ask",
  /** From the app itself: the hub process stopped (payload: whether it was started again). */
  stopped: "lifehq://hub/stopped",
} as const;

export interface MusicState {
  title: string;
  artist: string;
  playing: boolean;
  source: "local" | "youtube";
}

export type MusicAction = "toggle" | "next" | "previous" | "youtube";

/** Sends an event to the other windows (does nothing outside the desktop app). */
export function send<T>(event: string, payload?: T) {
  if (isTauri()) emit(event, payload).catch(() => {});
}

/** Listens for an event from the other windows. */
export async function receive<T>(
  event: string,
  handler: (payload: T) => void,
): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen<T>(event, (e) => handler(e.payload));
}
