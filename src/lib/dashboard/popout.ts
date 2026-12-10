import { invoke } from "@tauri-apps/api/core";
import { notify } from "../cmdline/notify.svelte";
import { isTauri } from "../fs/tauriStore";
import { boards } from "./boardStore.svelte";

/** Opens a dashboard in its own window, to put on another screen (or focuses it if open). */
export async function popOut(id: string) {
  if (!isTauri()) return notify.show("Pop-out windows are in the desktop app", "warn");
  const board = boards.get(id);
  try {
    await invoke("dashboard_window_open", { id: board.id, title: windowTitle(board.name) });
  } catch (error) {
    notify.show(String(error), "error");
  }
}

/** The pop-out's title; window rules (niri, Hyprland, KWin) can match it. */
export function windowTitle(name: string): string {
  return `${name} · LifeHQ dashboard`;
}
