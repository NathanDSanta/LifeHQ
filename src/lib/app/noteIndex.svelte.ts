import { noteTitle } from "../fs/path";
import type { NoteInfo } from "../vault/vault";
import { app } from "./state.svelte";

/** All notes, reloaded whenever the vault changes. Used for links, search and widgets. */
class NoteIndex {
  notes = $state<NoteInfo[]>([]);
  private byTitle = new Map<string, string>();

  async reload() {
    if (!app.vault) return;
    this.notes = await app.vault.allNotes();
    this.byTitle = new Map(this.notes.map((n) => [noteTitle(n.path).toLowerCase(), n.path]));
  }

  /** Path of the note a [[link]] points to: by title, or by full path. */
  resolve = (target: string): string | null => {
    const key = target.toLowerCase();
    return (
      this.byTitle.get(key) ??
      this.notes.find((n) => n.path.toLowerCase() === `${key}.md`)?.path ??
      null
    );
  };
}

export const noteIndex = new NoteIndex();
