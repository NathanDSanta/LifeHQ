import { listen } from "@tauri-apps/api/event";
import { app } from "../app/state.svelte";
import { noteIndex } from "../app/noteIndex.svelte";
import { notify } from "../cmdline/notify.svelte";
import { isTauri } from "../fs/tauriStore";
import { noteIcons } from "../sidebar/icons.svelte";
import { boards, BOARDS_PATH } from "../dashboard/boardStore.svelte";
import { EMPTY_STATUS, syncApi, type Overview, type SyncStatus } from "./api";

/** Sync's live state for the settings page and the top bar. */
class SyncState {
  overview = $state<Overview | null>(null);
  status = $state<SyncStatus>(EMPTY_STATUS);

  async refresh() {
    try {
      this.overview = await syncApi.overview();
      this.status = await syncApi.status();
    } catch (error) {
      notify.show(String(error), "error");
    }
  }

  /** Listens for the engine's news: status changes, and files sync wrote. */
  async watch() {
    if (!isTauri()) return;
    await listen<SyncStatus>("lifehq://sync-status", (e) => (this.status = e.payload));
    await listen<string[]>("lifehq://vault-changed", (e) => void reloadAfterSync(e.payload));
    await listen<{ Ok?: string; Err?: string }>("lifehq://backup-done", (e) => {
      if (e.payload.Err) notify.show(`Automatic backup failed: ${e.payload.Err}`, "error");
    });
  }
}

/** Another device changed files here: show them, including settings and icons. */
async function reloadAfterSync(paths: string[]) {
  if (paths.includes(".lifehq/settings.json")) await app.reloadSettings();
  if (paths.includes(".lifehq/icons.json")) await noteIcons.load();
  if (paths.includes(BOARDS_PATH)) await boards.load();
  await noteIndex.reload();
  app.changed();
  const conflicts = paths.filter((p) => p.includes(" (conflict "));
  if (conflicts.length) {
    notify.show(`Both devices changed a note; kept both: ${conflicts[0]}`, "warn", 8000);
  }
}

export const sync = new SyncState();
