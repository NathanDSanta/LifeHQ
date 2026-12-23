/** One line of a right-click menu. */
export interface MenuItem {
  label: string;
  /** A Lucide icon name (note or UI set). */
  icon?: string;
  /** Shortcut or short note shown on the right. */
  hint?: string;
  danger?: boolean;
  run: () => unknown;
}

/** A menu is items with "-" for a divider. */
export type MenuEntry = MenuItem | "-";

interface OpenMenu {
  x: number;
  y: number;
  entries: MenuEntry[];
}

/** The right-click menu: only actions for the thing under the pointer. */
class ContextMenu {
  current = $state<OpenMenu | null>(null);

  private last = { x: 0, y: 0 };

  show(event: MouseEvent, entries: MenuEntry[]) {
    event.preventDefault();
    event.stopPropagation();
    this.open(event.clientX, event.clientY, entries);
  }

  /** Opens under a button, like a dropdown, rather than at the pointer. */
  showBelow(anchor: Element, entries: MenuEntry[]) {
    const rect = anchor.getBoundingClientRect();
    this.open(rect.left, rect.bottom + 4, entries);
  }

  /** A second step ("Priority…"): another menu where the first one was. */
  next(entries: MenuEntry[]) {
    this.open(this.last.x, this.last.y, entries);
  }

  private open(x: number, y: number, entries: MenuEntry[]) {
    this.last = { x, y };
    const clean = tidy(entries);
    this.current = clean.length ? { x, y, entries: clean } : null;
  }

  close() {
    this.current = null;
  }
}

/** Drops dividers at the ends and doubled dividers, left over when optional items are skipped. */
export function tidy(entries: MenuEntry[]): MenuEntry[] {
  const out: MenuEntry[] = [];
  for (const entry of entries) {
    if (entry === "-" && (out.length === 0 || out[out.length - 1] === "-")) continue;
    out.push(entry);
  }
  while (out[out.length - 1] === "-") out.pop();
  return out;
}

export const contextMenu = new ContextMenu();
