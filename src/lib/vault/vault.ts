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
import { linkTargets, retargetLinks } from "./links";

/** Deleted notes and folders go here first, like Obsidian's .trash, so they can come back. */
export const TRASH_DIR = ".trash";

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

  /** Creates an empty folder and returns its path. */
  async createFolder(path: string): Promise<string> {
    await this.store.mkdir(path);
    return joinPath(path);
  }

  /**
   * Renames or moves a note or folder, and rewrites every [[link]] to what moved
   * (by title and by path) so no link breaks.
   */
  async rename(from: string, to: string): Promise<void> {
    if (from === to) return;
    const moved = await this.filesUnder(from);
    await this.store.rename(from, to);
    const renames = moved.map((path) => ({ from: path, to: to + path.slice(from.length) }));
    await this.rewriteLinks(renames);
    await this.refreshIndexOf(parentOf(from));
    await this.refreshIndexOf(parentOf(to));
  }

  /**
   * Renames many notes at once, going over the links only once. A name that's taken is
   * left alone. Returns what was renamed.
   */
  async renameMany(renames: { from: string; to: string }[]): Promise<typeof renames> {
    const done: typeof renames = [];
    try {
      for (const rename of renames) {
        if (await this.store.exists(rename.to)) continue;
        await this.store.rename(rename.from, rename.to);
        done.push(rename);
      }
    } finally {
      // Even if one failed: the links to those that did move must follow them.
      await this.rewriteLinks(done);
      const folders = new Set(done.flatMap(({ from, to }) => [parentOf(from), parentOf(to)]));
      for (const folder of folders) {
        if (folder && !(await this.store.list(folder)).length) await this.store.remove(folder);
        else await this.refreshIndexOf(folder);
      }
    }
    return done;
  }

  /** Moves a note or folder into .trash and returns where it went. */
  async trash(path: string): Promise<string> {
    let target = joinPath(TRASH_DIR, path);
    if (await this.store.exists(target)) target = withStamp(target, new Date());
    await this.store.rename(path, target);
    await this.refreshIndexOf(parentOf(path));
    return target;
  }

  /** Puts a trashed note or folder back where it was. */
  async restore(trashPath: string, original: string): Promise<void> {
    await this.store.rename(trashPath, original);
    await this.refreshIndexOf(parentOf(original));
  }

  async emptyTrash(): Promise<void> {
    await this.store.remove(TRASH_DIR);
  }

  /** Every file (notes, pictures, PDFs…), skipping hidden folders. For link suggestions. */
  async allFiles(dir = ""): Promise<string[]> {
    const files: string[] = [];
    for (const entry of await this.list(dir)) {
      if (entry.isDir) files.push(...(await this.allFiles(entry.path)));
      else files.push(entry.path);
    }
    return files;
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

  /** Adds an Index.md to a folder, with a live list of its contents. */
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

  /** The file itself, or every file inside a folder (hidden ones too). */
  private async filesUnder(path: string): Promise<string[]> {
    if (!(await this.isFolder(path))) return [path];
    const files: string[] = [];
    for (const e of await this.store.list(path)) {
      files.push(...(e.isDir ? await this.filesUnder(e.path) : [e.path]));
    }
    return files;
  }

  private async isFolder(path: string): Promise<boolean> {
    const siblings = await this.store.list(parentOf(path));
    return siblings.some((e) => e.path === joinPath(path) && e.isDir);
  }

  /** After files moved: updates links that named them by path, or by a title that changed. */
  private async rewriteLinks(renames: { from: string; to: string }[]): Promise<void> {
    const pairs = renames.flatMap(({ from, to }) => {
      const out: [string, string][] = [[linkName(from, true), linkName(to, true)]];
      if (linkName(from) !== linkName(to)) out.push([linkName(from), linkName(to)]);
      return out.filter(([a, b]) => a !== b);
    });
    if (!pairs.length) return;
    for (const note of await this.allNotes()) {
      if (!note.content.includes("[[")) continue;
      const next = pairs.reduce((text, [a, b]) => retargetLinks(text, a, b), note.content);
      if (next !== note.content) await this.store.write(note.path, next);
    }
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

/** How a [[link]] names a file: notes without ".md"; by title, or by full path. */
function linkName(path: string, full = false): string {
  const name = full ? path : baseName(path);
  return name.replace(/\.md$/i, "");
}

/** "Old note.md" → "Old note 2026-12-09 1805.md", for a second copy in the trash. */
function withStamp(path: string, now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const dot = path.lastIndexOf(".");
  const hasExt = dot > path.lastIndexOf("/");
  return hasExt ? `${path.slice(0, dot)} ${stamp}${path.slice(dot)}` : `${path} ${stamp}`;
}
