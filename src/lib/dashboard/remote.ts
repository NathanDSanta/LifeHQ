import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { app, type ViewId } from "../app/state.svelte";
import { isTauri } from "../fs/tauriStore";

/**
 * A popped-out dashboard has no tabs of its own. Opening a note or a page from one of
 * its widgets brings the main window forward and opens it there.
 */
type Navigation = { kind: "note"; path: string; line?: number } | { kind: "view"; view: ViewId };

const NAVIGATE = "lifehq://navigate";

/** Called in a pop-out: hand the request to the main window and bring it forward. */
export async function sendToMain(request: Navigation) {
  await emit(NAVIGATE, request);
  await invoke("main_focus");
}

/** Called once in the main window. */
export async function listenForNavigation() {
  if (!isTauri()) return;
  await listen<Navigation>(NAVIGATE, ({ payload }) => {
    if (payload.kind === "note") app.open(payload.path, payload.line);
    else app.go(payload.view);
  });
}
