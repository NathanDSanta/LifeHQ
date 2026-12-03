import type { Entry, FileStore } from "../fs/types";
import { baseName, joinPath, noteTitle, parentOf } from "../fs/path";
import { dailyPath, dailyTemplate } from "./daily";
import {
  INDEX_FILE,
  hasOwnText,
  indexList,
  indexPath,
  isIndexFile,
  newIndexNote,
  withIndexList,
} from "./folderIndex";
import { linkTargets } from "./links";

export interface NoteInfo {
  path: string;
  title: string;
  content: string;
}

/** Everything the app does with notes, on top of a FileStore. */
export class Vault {
  constructor(private store: FileStore) {}

  list(dir = ""): Promise<Entry[]> {
    return this.store.list(dir).then((all) => all.filter((e) => !e.name.startsWith(".")));
  }

  read(path: string): Promise<string> {
    return this.store.read(path);
  }

  async save(path: string, content: string): Promise<void> {
    await this.store.write(path, content);
    await this.refreshIndexOf(parentOf(path));
  }

  /** Opens the diary note for a day, creating it from the template the first time. */
  async openDaily(date: Date): Promise<string> {
    const path = dailyPath(date);
    if (!(await this.store.exists(path))) await this.save(path, dailyTemplate(date));
    return path;
  }

  async createNote(folder: string, title: string): Promise<string> {
    const path = joinPath(folder, `${title}.md`);
    await this.save(path, `# ${title}\n\n`);
    return path;
  }

  async remove(path: string): Promise<void> {
    await this.store.remove(path);
    await this.refreshIndexOf(parentOf(path));
  }

  /** Every Markdown note in the vault, depth first. */
  async allNotes(dir = ""): Promise<NoteInfo[]> {
    const notes: NoteInfo[] = [];
    for (const entry of await this.list(dir)) {
      if (entry.isDir) notes.push(...(await this.allNotes(entry.path)));
      else if (entry.name.endsWith(".md")) notes.push(await this.noteInfo(entry.path));
    }
    return notes;
  }

  async backlinks(path: string): Promise<NoteInfo[]> {
    const title = noteTitle(path);
    const notes = await this.allNotes();
    return notes.filter((n) => n.path !== path && linkTargets(n.content).includes(title));
  }

  async search(query: string): Promise<NoteInfo[]> {
    const q = query.toLowerCase();
    const notes = await this.allNotes();
    return notes.filter(
      (n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q),
    );
  }

  // Folder indexes -------------------------------------------------------

  isIndexed(folder: string): Promise<boolean> {
    return this.store.exists(indexPath(folder));
  }

  /** Turns a folder into a hub by adding Index.md with a live list of its contents. */
  async enableIndex(folder: string): Promise<void> {
    if (await this.isIndexed(folder)) return;
    const list = await this.buildList(folder);
    await this.store.write(indexPath(folder), newIndexNote(baseName(folder) || "Vault", list));
    if (folder) await this.refreshIndexOf(parentOf(folder));
  }

  /** Removes the folder's Index.md. Returns false (and keeps it) if it holds your own text and force is off. */
  async disableIndex(folder: string, force = false): Promise<boolean> {
    const path = indexPath(folder);
    if (!(await this.store.exists(path))) return true;
    if (!force && hasOwnText(await this.store.read(path))) return false;
    await this.store.remove(path);
    if (folder) await this.refreshIndexOf(parentOf(folder));
    return true;
  }

  /** Rewrites the generated list in a folder's Index.md, if the folder is indexed. */
  async refreshIndexOf(folder: string): Promise<void> {
    const path = indexPath(folder);
    if (!(await this.store.exists(path))) return;
    const current = await this.store.read(path);
    const next = withIndexList(current, await this.buildList(folder));
    if (next !== current) await this.store.write(path, next);
  }

  private async buildList(folder: string): Promise<string> {
    const children = await this.list(folder);
    const indexed = new Set<string>();
    for (const c of children) if (c.isDir && (await this.isIndexed(c.path))) indexed.add(c.path);
    return indexList(children, indexed);
  }

  private async noteInfo(path: string): Promise<NoteInfo> {
    const content = await this.store.read(path);
    const title = isIndexFile(path)
      ? `${baseName(parentOf(path)) || "Vault"} index`
      : noteTitle(path);
    return { path, title, content };
  }
}

export { INDEX_FILE };
