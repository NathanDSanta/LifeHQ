import type { Entry, FileStore } from "./types";
import { baseName, joinPath, parentOf } from "./path";

/** Keeps the vault in memory. Used in the browser preview and in tests. */
export class MemoryStore implements FileStore {
  private files = new Map<string, string>();
  private binaries = new Map<string, Uint8Array>();
  /** Folders made with mkdir, so an empty folder still shows up. */
  private dirs = new Set<string>();
  /** Notes written here; what it started with has no known time. */
  private made = new Map<string, number>();

  constructor(seed: Record<string, string> = {}) {
    for (const [path, content] of Object.entries(seed)) this.files.set(joinPath(path), content);
  }

  async list(dir: string): Promise<Entry[]> {
    const root = joinPath(dir);
    const found = new Map<string, Entry>();
    const add = (path: string, isLeafDir: boolean) => {
      if (root && !path.startsWith(root + "/")) return;
      const rest = root ? path.slice(root.length + 1) : path;
      const [first, ...more] = rest.split("/");
      const childPath = joinPath(root, first);
      const isDir = more.length > 0 || isLeafDir;
      if (!found.get(childPath)?.isDir)
        found.set(childPath, { path: childPath, name: first, isDir });
    };
    for (const path of this.files.keys()) add(path, false);
    for (const path of this.dirs) add(path, true);
    return [...found.values()].sort(byFoldersThenName);
  }

  async read(path: string): Promise<string> {
    const content = this.files.get(joinPath(path));
    if (content === undefined) throw new Error(`Not found: ${path}`);
    return content;
  }

  async write(path: string, content: string): Promise<void> {
    if (!this.files.has(joinPath(path))) this.made.set(joinPath(path), Date.now());
    this.files.set(joinPath(path), content);
  }

  async remove(path: string): Promise<void> {
    const target = joinPath(path);
    const inside = (key: string) => key === target || key.startsWith(target + "/");
    for (const key of [...this.files.keys()]) if (inside(key)) this.files.delete(key);
    for (const key of [...this.binaries.keys()]) if (inside(key)) this.binaries.delete(key);
    for (const key of [...this.dirs]) if (inside(key)) this.dirs.delete(key);
  }

  async rename(from: string, to: string): Promise<void> {
    const source = joinPath(from);
    const target = joinPath(to);
    if (!source || !target) throw new Error("Cannot move the vault itself");
    if (await this.exists(target)) throw new Error(`Something is already called ${target}`);
    if (!(await this.exists(source))) throw new Error(`Not found: ${from}`);
    const moved = (key: string) =>
      key === source
        ? target
        : key.startsWith(source + "/")
          ? target + key.slice(source.length)
          : null;
    for (const map of [this.files, this.binaries] as Map<string, unknown>[]) {
      for (const [key, value] of [...map]) {
        const next = moved(key);
        if (next === null) continue;
        map.delete(key);
        map.set(next, value);
      }
    }
    for (const key of [...this.dirs]) {
      const next = moved(key);
      if (next !== null) (this.dirs.delete(key), this.dirs.add(next));
    }
    // Keep the old parent visible if it is now empty, as a real folder would be.
    const parent = parentOf(source);
    if (parent && !(await this.exists(parent))) this.dirs.add(parent);
  }

  async mkdir(path: string): Promise<void> {
    if (joinPath(path)) this.dirs.add(joinPath(path));
  }

  async times(): Promise<Record<string, number>> {
    return Object.fromEntries(this.made);
  }

  async readBytes(path: string): Promise<Uint8Array> {
    const bytes = this.binaries.get(joinPath(path));
    if (!bytes) throw new Error(`Not found: ${path}`);
    return bytes;
  }

  async writeBytes(path: string, bytes: Uint8Array): Promise<void> {
    this.binaries.set(joinPath(path), bytes);
    this.files.set(joinPath(path), ""); // so list() and exists() see it
  }

  async exists(path: string): Promise<boolean> {
    const target = joinPath(path);
    if (this.files.has(target) || this.dirs.has(target)) return true;
    const under = (k: string) => k.startsWith(target + "/");
    return [...this.files.keys()].some(under) || [...this.dirs].some(under);
  }
}

export function byFoldersThenName(a: Entry, b: Entry): number {
  if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
  return baseName(a.path).localeCompare(baseName(b.path));
}
