import { DEFAULT_LAYOUT, resizeGrid, type Layout } from "./grid";

/** One dashboard design: a name and its grid of widgets. */
export interface Board {
  id: string;
  name: string;
  layout: Layout;
}

/** A blank board: an empty grid the same size as the default one. */
export const EMPTY_LAYOUT: Layout = {
  cols: DEFAULT_LAYOUT.cols,
  rows: DEFAULT_LAYOUT.rows,
  widgets: [],
};

export function homeBoard(layout: Layout = DEFAULT_LAYOUT): Board {
  return { id: "home", name: "Home", layout: structuredClone(layout) };
}

/**
 * Reads the saved boards. Before there were several, the one dashboard lived in
 * `.lifehq/dashboard.json`: it becomes "Home". There is always at least one board.
 */
export function parseBoards(saved: string | null, legacy: Layout | null): Board[] {
  let raw: unknown = null;
  try {
    raw = saved ? JSON.parse(saved) : null;
  } catch {
    raw = null;
  }
  const list = (raw as { boards?: unknown })?.boards;
  const boards: Board[] = [];
  const ids = new Set<string>();
  for (const item of Array.isArray(list) ? list : []) {
    const board = repairBoard(item);
    if (board && !ids.has(board.id)) {
      ids.add(board.id);
      boards.push(board);
    }
  }
  return boards.length ? boards : [homeBoard(legacy ?? DEFAULT_LAYOUT)];
}

function repairBoard(item: unknown): Board | null {
  const b = item as Partial<Board> | null;
  if (!b || typeof b.id !== "string" || !b.id || !b.layout) return null;
  const layout = b.layout as Layout;
  if (!Number.isFinite(layout.cols) || !Number.isFinite(layout.rows)) return null;
  const widgets = Array.isArray(layout.widgets) ? layout.widgets : [];
  return {
    id: b.id,
    name: typeof b.name === "string" && b.name.trim() ? b.name.trim() : "Dashboard",
    // Resizing to its own size puts every widget back inside the grid.
    layout: resizeGrid({ ...layout, widgets }, layout.cols, layout.rows),
  };
}

export function serializeBoards(boards: Board[]): string {
  return JSON.stringify({ version: 1, boards }, null, 2);
}

/** The board with this id, or the first one. */
export function findBoard(boards: Board[], id?: string | null): Board {
  return boards.find((b) => b.id === id) ?? boards[0];
}

/** "Work screen" → "work-screen", made unique among the existing ids. */
export function boardId(name: string, boards: Board[]): string {
  const base =
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "") // é → e
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32) || "dashboard";
  const taken = new Set(boards.map((b) => b.id));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** A free name like "Dashboard 2", for a new board. */
export function nextName(boards: Board[], base = "Dashboard"): string {
  const names = new Set(boards.map((b) => b.name.toLowerCase()));
  if (!names.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) if (!names.has(`${base} ${n}`.toLowerCase())) return `${base} ${n}`;
}

export function addBoard(boards: Board[], name: string, layout: Layout = EMPTY_LAYOUT): Board[] {
  const board = { id: boardId(name, boards), name: name.trim(), layout: structuredClone(layout) };
  return [...boards, board];
}

export function renameBoard(boards: Board[], id: string, name: string): Board[] {
  const clean = name.trim();
  return boards.map((b) => (b.id === id && clean ? { ...b, name: clean } : b));
}

/** Removes a board; the last one always stays. */
export function removeBoard(boards: Board[], id: string): Board[] {
  return boards.length > 1 ? boards.filter((b) => b.id !== id) : boards;
}

export function setLayout(boards: Board[], id: string, layout: Layout): Board[] {
  return boards.map((b) => (b.id === id ? { ...b, layout } : b));
}

/** Moves a board one place earlier (-1) or later (+1) in the list. */
export function moveBoard(boards: Board[], id: string, step: -1 | 1): Board[] {
  const from = boards.findIndex((b) => b.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= boards.length) return boards;
  const next = [...boards];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
