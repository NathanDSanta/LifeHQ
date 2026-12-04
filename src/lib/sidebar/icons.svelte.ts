import { app } from "../app/state.svelte";
import { ICONS_PATH, parseIcons } from "./noteIcons";

/** Your own icons for folders and notes, saved in the vault. */
class NoteIconChoices {
  chosen = $state<Record<string, string>>({});
  /** The row whose icon picker is open, and where to show it. */
  picking = $state<{ path: string; x: number; y: number; fallback: string } | null>(null);

  async load() {
    const store = app.fileStore;
    if (!store) return;
    this.chosen = parseIcons(
      (await store.exists(ICONS_PATH)) ? await store.read(ICONS_PATH) : null,
    );
  }

  async set(path: string, name: string | null) {
    const next = { ...this.chosen };
    if (name) next[path] = name;
    else delete next[path];
    this.chosen = next;
    await app.fileStore?.write(ICONS_PATH, JSON.stringify(next, null, 2));
  }
}

export const noteIcons = new NoteIconChoices();
