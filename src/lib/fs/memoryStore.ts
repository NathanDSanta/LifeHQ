import type { Entry, FileStore } from "./types";
import { baseName, joinPath } from "./path";

/** Keeps the vault in memory. Used in the browser preview and in tests. */
export class MemoryStore implements FileStore {
  private files = new Map<string, string>();
  private binaries = new Map<string, Uint8Array>();

  constructor(seed: Record<string, string> = {}) {
    for (const [path, content] of Object.entries(seed)) this.files.set(joinPath(path), content);
  }

  async list(dir: string): Promise<Entry[]> {
    const root = joinPath(dir);
    const found = new Map<string, Entry>();
    for (const path of this.files.keys()) {
      if (root && !path.startsWith(root + "/")) continue;
      const rest = root ? path.slice(root.length + 1) : path;
      const [first, ...more] = rest.split("/");
      const childPath = joinPath(root, first);
      found.set(childPath, { path: childPath, name: first, isDir: more.length > 0 });
    }
    return [...found.values()].sort(byFoldersThenName);
  }

  async read(path: string): Promise<string> {
    const content = this.files.get(joinPath(path));
    if (content === undefined) throw new Error(`Not found: ${path}`);
    return content;
  }

  async write(path: string, content: string): Promise<void> {
    this.files.set(joinPath(path), content);
  }

  async remove(path: string): Promise<void> {
    const target = joinPath(path);
    for (const key of [...this.files.keys()]) {
      if (key === target || key.startsWith(target + "/")) this.files.delete(key);
    }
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
    if (this.files.has(target)) return true;
    return [...this.files.keys()].some((k) => k.startsWith(target + "/"));
  }
}

export function byFoldersThenName(a: Entry, b: Entry): number {
  if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
  return baseName(a.path).localeCompare(baseName(b.path));
}
