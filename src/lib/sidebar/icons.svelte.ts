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
    await this.save(next);
  }

  /** Keeps your icons when a note or folder is renamed or moved. */
  async move(from: string, to: string) {
    await this.save(movePaths(this.chosen, from, to));
  }

  /** Drops the icons of a deleted note or folder. */
  async forget(path: string) {
    await this.save(movePaths(this.chosen, path, null));
  }

  private async save(next: Record<string, string>) {
    if (JSON.stringify(next) === JSON.stringify(this.chosen)) return;
    this.chosen = next;
    await app.fileStore?.write(ICONS_PATH, JSON.stringify(next, null, 2));
  }
}

export const noteIcons = new NoteIconChoices();

/** Re-keys entries at or under `from` to `to` (or drops them when `to` is null). */
export function movePaths(
  chosen: Record<string, string>,
  from: string,
  to: string | null,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [path, icon] of Object.entries(chosen)) {
    const inside = path === from || path.startsWith(from + "/");
    if (!inside) out[path] = icon;
    else if (to !== null) out[to + path.slice(from.length)] = icon;
  }
  return out;
}
