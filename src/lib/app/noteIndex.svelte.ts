import { noteTitle } from "../fs/path";
import { dayNames } from "../vault/dayNames.svelte";
import type { NoteInfo } from "../vault/vault";
import { app } from "./state.svelte";

/** All notes, reloaded whenever the vault changes. Used for links, search and widgets. */
class NoteIndex {
  notes = $state<NoteInfo[]>([]);
  /** Every file, pictures and PDFs too, for [[link]] suggestions. */
  files = $state<string[]>([]);
  private byTitle = new Map<string, string>();

  async reload() {
    if (!app.vault) return;
    const [notes, files] = await Promise.all([app.vault.allNotes(), app.vault.allFiles()]);
    dayNames.learn(notes.map((n) => n.path));
    this.notes = notes;
    this.files = files;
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
