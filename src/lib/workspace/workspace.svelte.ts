import type { FileStore } from "../fs/types";
import { dailyPath } from "../vault/daily";
import * as panes from "./panes";
import type { Direction, Layout, Tab } from "./panes";

export const WORKSPACE_PATH = ".lifehq/workspace.json";

/** The open tabs and splits. Saved in the vault so they come back next time. */
class Workspace {
  layout = $state<Layout>(panes.emptyLayout());
  /** A line to put the cursor on when a note opens, e.g. from the tasks list. */
  pendingLine = $state<{ path: string; line: number } | null>(null);
  /** Where you have been, for Back and Forward. */
  private visited = $state<Tab[]>([]);
  private at = $state(-1);
  private store: FileStore | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;

  async init(store: FileStore) {
    this.store = store;
    if (!(await store.exists(WORKSPACE_PATH))) return this.remember();
    try {
      this.layout = panes.repairLayout(JSON.parse(await store.read(WORKSPACE_PATH)));
    } catch {
      this.layout = panes.emptyLayout();
    }
    this.remember();
  }

  get active(): Tab | undefined {
    return panes.activeTab(this.layout);
  }

  get activePath(): string | null {
    return this.active ? pathOf(this.active) : null;
  }

  /** Opens another tab next to this one. */
  open(tab: Tab) {
    this.apply(panes.openTab(this.layout, tab));
  }

  /** Goes somewhere in the current tab, as a link does in a browser. */
  go(tab: Tab) {
    this.apply(panes.replaceTab(this.layout, tab));
  }

  openNote(path: string, line?: number) {
    if (line !== undefined) this.pendingLine = { path, line };
    this.go(path === dailyPath(new Date()) ? { kind: "today" } : { kind: "note", path });
  }

  /** Notes you were in lately, newest first. */
  get recent(): string[] {
    return [...new Set(this.visited.toReversed().flatMap((tab) => pathOf(tab) ?? []))];
  }

  get canGoBack() {
    return this.at > 0;
  }

  get canGoForward() {
    return this.at < this.visited.length - 1;
  }

  /** Back (-1) or forward (1) through the places you have been. */
  travel(step: -1 | 1) {
    const to = this.visited[this.at + step];
    if (!to) return;
    this.at += step;
    this.apply(panes.replaceTab(this.layout, to), false);
  }

  close() {
    this.apply(panes.closeTab(this.layout));
  }

  closePane() {
    this.apply(panes.closePane(this.layout));
  }

  only() {
    this.apply(panes.onlyPane(this.layout));
  }

  /** Closes everything and goes back to today. */
  reset() {
    this.apply(panes.emptyLayout());
  }

  cycle(delta: number) {
    this.apply(panes.cycleTab(this.layout, delta));
  }

  split(kind: "vertical" | "horizontal", tab?: Tab) {
    this.apply(panes.split(this.layout, kind, tab));
  }

  move(direction: Direction) {
    this.apply(panes.moveFocus(this.layout, direction));
  }

  focus(col: number, row: number) {
    if (col === this.layout.focus.col && row === this.layout.focus.row) return;
    this.apply(panes.focusPane(this.layout, col, row));
  }

  selectTab(col: number, row: number, index: number) {
    const layout = panes.focusPane(this.layout, col, row);
    const pane = layout.columns[col][row];
    this.apply(panes.openTab(layout, pane.tabs[index]));
  }

  closeTabAt(col: number, row: number, index: number) {
    this.selectTab(col, row, index);
    this.close();
  }

  rename(from: string, to: string) {
    this.visited = this.visited.map((tab) =>
      panes.isUnder(tab.path, from) ? { ...tab, path: to + tab.path!.slice(from.length) } : tab,
    );
    this.apply(panes.renamePath(this.layout, from, to));
  }

  /** Closes the tabs of a deleted note or folder. */
  forget(path: string) {
    this.visited = this.visited.filter((tab) => !panes.isUnder(tab.path, path));
    this.at = Math.min(this.at, this.visited.length - 1);
    this.apply(panes.closePath(this.layout, path));
  }

  swapTab(col: number, row: number, index: number, tab: Tab) {
    this.apply(panes.swapTab(this.layout, col, row, index, tab));
  }

  closeOthers(col: number, row: number, index: number) {
    this.apply(panes.keepOnly(this.layout, col, row, index));
  }

  closeRight(col: number, row: number, index: number) {
    this.apply(panes.closeRightOf(this.layout, col, row, index));
  }

  /** Opens a tab in a new split next to (or below) the focused pane. */
  openSplit(tab: Tab, kind: "vertical" | "horizontal" = "vertical") {
    this.split(kind, tab);
  }

  private remember() {
    const tab = this.active;
    const last = this.visited[this.at];
    if (!tab || (last && panes.sameTab(tab, last))) return;
    this.visited = [...this.visited.slice(0, this.at + 1), tab].slice(-50);
    this.at = this.visited.length - 1;
  }

  private apply(next: Layout, remember = true) {
    this.layout = next;
    if (remember) this.remember();
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), 400);
  }

  private save() {
    this.store?.write(WORKSPACE_PATH, JSON.stringify(this.layout));
  }
}

/** The note a tab shows: today's page is today's diary note. */
export function pathOf(tab: Tab): string | null {
  if (tab.kind === "today") return dailyPath(new Date());
  return tab.kind === "note" ? (tab.path ?? null) : null;
}

export const workspace = new Workspace();
