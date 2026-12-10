import type { FileStore } from "../fs/types";
import * as panes from "./panes";
import type { Direction, Layout, Tab } from "./panes";

export const WORKSPACE_PATH = ".lifehq/workspace.json";

/** The open tabs and splits. Saved in the vault so they come back next time. */
class Workspace {
  layout = $state<Layout>(panes.emptyLayout());
  /** A line to put the cursor on when a note opens, e.g. from the tasks list. */
  pendingLine = $state<{ path: string; line: number } | null>(null);
  private store: FileStore | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;

  async init(store: FileStore) {
    this.store = store;
    if (!(await store.exists(WORKSPACE_PATH))) return;
    try {
      this.layout = panes.repairLayout(JSON.parse(await store.read(WORKSPACE_PATH)));
    } catch {
      this.layout = panes.emptyLayout();
    }
  }

  get active(): Tab | undefined {
    return panes.activeTab(this.layout);
  }

  get activePath(): string | null {
    const tab = this.active;
    return tab?.kind === "note" ? (tab.path ?? null) : null;
  }

  open(tab: Tab) {
    this.apply(panes.openTab(this.layout, tab));
  }

  openNote(path: string, line?: number) {
    if (line !== undefined) this.pendingLine = { path, line };
    this.open({ kind: "note", path });
  }

  replace(tab: Tab) {
    this.apply(panes.replaceTab(this.layout, tab));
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

  /** Closes everything and goes back to the dashboard. */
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
    this.apply(panes.renamePath(this.layout, from, to));
  }

  /** Closes the tabs of a deleted note or folder. */
  forget(path: string) {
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

  private apply(next: Layout) {
    this.layout = next;
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), 400);
  }

  private save() {
    this.store?.write(WORKSPACE_PATH, JSON.stringify(this.layout));
  }
}

export const workspace = new Workspace();
