import { parentOf } from "../fs/path";

/** Which sidebar folders are open. Shared, so "New note here" can open the folder it adds to. */
class TreeState {
  open = $state<Record<string, boolean>>({});

  toggle(path: string) {
    this.open = { ...this.open, [path]: !this.open[path] };
  }

  /** Opens a folder and every folder above it. */
  expand(path: string) {
    const next = { ...this.open };
    for (let p = path; p; p = parentOf(p)) next[p] = true;
    this.open = next;
  }

  collapseAll() {
    this.open = {};
  }

  /** Keeps a renamed folder (and the folders inside it) open. */
  rename(from: string, to: string) {
    const next: Record<string, boolean> = {};
    for (const [path, isOpen] of Object.entries(this.open)) {
      const inside = path === from || path.startsWith(from + "/");
      next[inside ? to + path.slice(from.length) : path] = isOpen;
    }
    this.open = next;
  }
}

export const tree = new TreeState();
