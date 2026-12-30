/**
 * Open tabs and how the window is split, as plain data so it is easy to test and save.
 * A vertical split adds a column to the right, a horizontal one a row below, inside the
 * current column.
 */

export type TabKind =
  "today" | "note" | "tasks" | "planner" | "map" | "projects" | "project" | "github" | "dashboard";

/** Every kind of tab; saved tabs of any other kind (like the old Music tab) are dropped. */
const TAB_KINDS: readonly string[] = [
  "today",
  "note",
  "tasks",
  "planner",
  "map",
  "projects",
  "project",
  "github",
  "dashboard",
];

export interface Tab {
  kind: TabKind;
  /** Vault path, for notes. */
  path?: string;
  /** Which dashboard design, for dashboard tabs (none: the first one). */
  board?: string;
  /** Which repository, for the GitHub page (none: all of them). */
  repo?: string;
}

export interface Pane {
  tabs: Tab[];
  active: number;
}

export interface Layout {
  /** Columns from left to right; each column holds panes from top to bottom. */
  columns: Pane[][];
  focus: { col: number; row: number };
}

export type Direction = "left" | "right" | "up" | "down";

export const HOME: Tab = { kind: "today" };

export function emptyLayout(): Layout {
  return { columns: [[{ tabs: [HOME], active: 0 }]], focus: { col: 0, row: 0 } };
}

export function sameTab(a: Tab, b: Tab): boolean {
  return (
    a.kind === b.kind &&
    (a.path ?? "") === (b.path ?? "") &&
    (a.board ?? "") === (b.board ?? "") &&
    (a.repo ?? "") === (b.repo ?? "")
  );
}

/** A saved tab that still makes sense: a known kind, and notes with a path. */
function validTab(tab: Tab): boolean {
  const needsPath = tab?.kind === "note" || tab?.kind === "project";
  return TAB_KINDS.includes(tab?.kind) && (!needsPath || !!tab.path);
}

export function focusedPane(layout: Layout): Pane {
  return layout.columns[layout.focus.col][layout.focus.row];
}

export function activeTab(layout: Layout): Tab | undefined {
  const pane = focusedPane(layout);
  return pane.tabs[pane.active];
}

/** Changes only the focused pane, returning a new layout. */
function withFocusedPane(layout: Layout, change: (pane: Pane) => Pane): Layout {
  const { col, row } = layout.focus;
  const columns = layout.columns.map((column, c) =>
    c === col ? column.map((pane, r) => (r === row ? change(pane) : pane)) : column,
  );
  return { ...layout, columns };
}

/** Shows a tab in the focused pane: switches to it if open there, else opens it after the current one. */
export function openTab(layout: Layout, tab: Tab): Layout {
  // "The dashboard" with no board named goes to the dashboard tab already open, any board.
  const anyBoard = (t: Tab) => tab.kind === "dashboard" && !tab.board && t.kind === "dashboard";
  return withFocusedPane(layout, (pane) => {
    const index = pane.tabs.findIndex((t) => sameTab(t, tab) || anyBoard(t));
    if (index !== -1) return { ...pane, active: index };
    const at = pane.tabs.length ? pane.active + 1 : 0;
    const tabs = [...pane.tabs.slice(0, at), tab, ...pane.tabs.slice(at)];
    return { tabs, active: at };
  });
}

/** Shows a tab in place of the current one, or goes to it if it is already open. */
export function replaceTab(layout: Layout, tab: Tab): Layout {
  const pane = focusedPane(layout);
  const open = pane.tabs.some((t) => sameTab(t, tab));
  const onBoard = tab.kind === "dashboard" && !tab.board && activeTab(layout)?.kind === "dashboard";
  if (!pane.tabs.length || open || onBoard) return openTab(layout, tab);
  return withFocusedPane(layout, (p) => ({
    ...p,
    tabs: p.tabs.map((t, i) => (i === p.active ? tab : t)),
  }));
}

export function cycleTab(layout: Layout, delta: number): Layout {
  return withFocusedPane(layout, (pane) => {
    const count = pane.tabs.length;
    if (count === 0) return pane;
    return { ...pane, active: (((pane.active + delta) % count) + count) % count };
  });
}

/** Closes the current tab. An emptied pane closes too, unless it is the last one. */
export function closeTab(layout: Layout): Layout {
  const pane = focusedPane(layout);
  const tabs = pane.tabs.filter((_, i) => i !== pane.active);
  if (tabs.length === 0 && paneCount(layout) > 1) return closePane(layout);
  const next = withFocusedPane(layout, () => ({
    tabs: tabs.length ? tabs : [HOME],
    active: Math.min(pane.active, Math.max(tabs.length - 1, 0)),
  }));
  return next;
}

/** Closes the focused pane and every tab in it. */
export function closePane(layout: Layout): Layout {
  if (paneCount(layout) === 1) return layout;
  const { col, row } = layout.focus;
  const columns = layout.columns
    .map((column, c) => (c === col ? column.filter((_, r) => r !== row) : column))
    .filter((column) => column.length > 0);
  const newCol = Math.min(col, columns.length - 1);
  const newRow = Math.min(columns[newCol].length - 1, newCol === col ? row : 0);
  return { columns, focus: { col: newCol, row: Math.max(newRow, 0) } };
}

/** Keeps only the focused pane. */
export function onlyPane(layout: Layout): Layout {
  return { columns: [[focusedPane(layout)]], focus: { col: 0, row: 0 } };
}

export function paneCount(layout: Layout): number {
  return layout.columns.reduce((sum, column) => sum + column.length, 0);
}

/** Splits the focused pane; the new pane shows the same tab and gets the focus. */
export function split(layout: Layout, kind: "vertical" | "horizontal", tab?: Tab): Layout {
  const current = activeTab(layout) ?? HOME;
  const pane: Pane = { tabs: [tab ?? current], active: 0 };
  const { col, row } = layout.focus;
  if (kind === "vertical") {
    const columns = [...layout.columns];
    columns.splice(col + 1, 0, [pane]);
    return { columns, focus: { col: col + 1, row: 0 } };
  }
  const columns = layout.columns.map((column, c) =>
    c === col ? [...column.slice(0, row + 1), pane, ...column.slice(row + 1)] : column,
  );
  return { columns, focus: { col, row: row + 1 } };
}

/** Moves the focus to the neighbouring pane. */
export function moveFocus(layout: Layout, direction: Direction): Layout {
  const { col, row } = layout.focus;
  if (direction === "up" || direction === "down") {
    const rows = layout.columns[col].length;
    const next = clampIndex(row + (direction === "down" ? 1 : -1), rows);
    return { ...layout, focus: { col, row: next } };
  }
  const nextCol = clampIndex(col + (direction === "right" ? 1 : -1), layout.columns.length);
  const nextRow = Math.min(row, layout.columns[nextCol].length - 1);
  return { ...layout, focus: { col: nextCol, row: nextRow } };
}

export function focusPane(layout: Layout, col: number, row: number): Layout {
  const c = clampIndex(col, layout.columns.length);
  return { ...layout, focus: { col: c, row: clampIndex(row, layout.columns[c].length) } };
}

/** True when path is the note itself, or inside the folder. */
export function isUnder(path: string | undefined, target: string): boolean {
  return path === target || (!!path && path.startsWith(target + "/"));
}

/** Points every tab of a renamed note (or of the notes in a renamed folder) at its new path. */
export function renamePath(layout: Layout, from: string, to: string): Layout {
  const rename = (tab: Tab): Tab =>
    isUnder(tab.path, from) ? { ...tab, path: to + tab.path!.slice(from.length) } : tab;
  const columns = layout.columns.map((column) =>
    column.map((pane) => ({ ...pane, tabs: pane.tabs.map(rename) })),
  );
  return { ...layout, columns };
}

/** Closes every tab of a deleted note, or of the notes in a deleted folder. */
export function closePath(layout: Layout, path: string): Layout {
  const columns = layout.columns
    .map((column) =>
      column
        .map((pane) => {
          const active = pane.tabs[pane.active];
          const tabs = pane.tabs.filter((t) => !isUnder(t.path, path));
          const kept = tabs.indexOf(active);
          return { tabs, active: kept === -1 ? Math.max(0, pane.active - 1) : kept };
        })
        .filter((pane) => pane.tabs.length > 0),
    )
    .filter((column) => column.length > 0);
  if (!columns.length) return emptyLayout();
  const fixed = columns.map((c) =>
    c.map((p) => ({ ...p, active: clampIndex(p.active, p.tabs.length) })),
  );
  return focusPane({ columns: fixed, focus: layout.focus }, layout.focus.col, layout.focus.row);
}

/** Swaps one tab for another in place, e.g. a dashboard tab showing another board. */
export function swapTab(layout: Layout, col: number, row: number, index: number, tab: Tab): Layout {
  return mapPane(layout, col, row, (pane) => ({
    ...pane,
    tabs: pane.tabs.map((t, i) => (i === index ? tab : t)),
  }));
}

/** Closes every tab in a pane except one, like "Close others". */
export function keepOnly(layout: Layout, col: number, row: number, index: number): Layout {
  return mapPane(layout, col, row, (pane) => ({ tabs: [pane.tabs[index]], active: 0 }));
}

/** Closes the tabs to the right of one, like a browser's "Close tabs to the right". */
export function closeRightOf(layout: Layout, col: number, row: number, index: number): Layout {
  return mapPane(layout, col, row, (pane) => ({
    tabs: pane.tabs.slice(0, index + 1),
    active: Math.min(pane.active, index),
  }));
}

function mapPane(layout: Layout, col: number, row: number, change: (p: Pane) => Pane): Layout {
  const columns = layout.columns.map((column, c) =>
    c === col ? column.map((pane, r) => (r === row ? change(pane) : pane)) : column,
  );
  return { ...layout, columns };
}

/** Repairs a saved layout that is missing parts or points outside itself. */
export function repairLayout(saved: unknown): Layout {
  const layout = saved as Layout;
  if (!layout?.columns?.length) return emptyLayout();
  const columns = layout.columns
    .map((column) =>
      Array.isArray(column)
        ? column
            .map((p) => ({ ...p, tabs: (p?.tabs ?? []).filter(validTab) }))
            .filter((p) => p.tabs.length)
        : [],
    )
    .filter((column) => column.length > 0)
    .map((column) =>
      column.map((p) => ({ tabs: p.tabs, active: clampIndex(p.active ?? 0, p.tabs.length) })),
    );
  if (!columns.length) return emptyLayout();
  return focusPane({ columns, focus: { col: 0, row: 0 } }, layout.focus?.col, layout.focus?.row);
}

function clampIndex(value: number, length: number): number {
  return Math.max(0, Math.min(Number.isFinite(value) ? value : 0, length - 1));
}
