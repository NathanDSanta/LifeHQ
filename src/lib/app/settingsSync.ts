import { emit, listen } from "@tauri-apps/api/event";
import { isTauri } from "../fs/tauriStore";
import type { Settings } from "./settings";

/**
 * Tells the other LifeHQ windows (like the desktop companion) that settings
 * changed, so your new outfit or room shows up there straight away.
 */
const EVENT = "lifehq://settings-changed";

export function announceSettings(settings: Settings) {
  if (!isTauri()) return;
  emit(EVENT, JSON.parse(JSON.stringify(settings))).catch(() => {});
}

export async function onSettingsChanged(handler: (s: Settings) => void): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<Settings>(EVENT, (event) => handler(event.payload));
}
