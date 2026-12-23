/** Notes and folders picked in the sidebar with Shift, to move or delete together. */
class Selection {
  paths = $state<string[]>([]);
  /** Where a Shift click counts from. */
  private from: string | null = null;

  /** A plain click: nothing is picked, and the next Shift click starts here. */
  start(path: string) {
    this.paths = [];
    this.from = path;
  }

  /** A Shift click: everything shown between the last click and this one. */
  extend(path: string, shown: string[], open: string | null) {
    const from = shown.indexOf(this.from ?? open ?? path);
    const to = shown.indexOf(path);
    if (from === -1) {
      this.from = path;
      this.paths = [path];
      return;
    }
    this.paths = shown.slice(Math.min(from, to), Math.max(from, to) + 1);
  }

  clear() {
    this.paths = [];
  }

  has(path: string): boolean {
    return this.paths.includes(path);
  }

  /** What acting on a row acts on: all that's picked if it is, or just the row. */
  with(path: string): string[] {
    return this.has(path) ? topmost(this.paths) : [path];
  }
}

/** Without what is already inside another one: it moves or goes with its folder. */
export function topmost(paths: string[]): string[] {
  return paths.filter((p) => !paths.some((other) => p.startsWith(`${other}/`)));
}

export const selection = new Selection();
