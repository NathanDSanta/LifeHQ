/** Where a widget sits on the dashboard grid, in cells. */
export interface Placement {
  id: string;
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  cols: number;
  rows: number;
  widgets: Placement[];
}

export const MIN_SIZE = 1;
export const MAX_GRID = 24;

export function overlaps(a: Placement, b: Placement): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Keeps a widget inside the grid, shrinking it first if the grid is too small. */
export function clamp(p: Placement, cols: number, rows: number): Placement {
  const w = Math.max(MIN_SIZE, Math.min(p.w, cols));
  const h = Math.max(MIN_SIZE, Math.min(p.h, rows));
  const x = Math.max(0, Math.min(p.x, cols - w));
  const y = Math.max(0, Math.min(p.y, rows - h));
  return { ...p, x, y, w, h };
}

/** True if the widget fits inside the grid without touching any other widget. */
export function fits(layout: Layout, p: Placement): boolean {
  const inside = p.x >= 0 && p.y >= 0 && p.x + p.w <= layout.cols && p.y + p.h <= layout.rows;
  return inside && layout.widgets.every((o) => o.id === p.id || !overlaps(o, p));
}

/** Moves or resizes one widget; returns the layout unchanged if it would not fit. */
export function place(layout: Layout, next: Placement): Layout {
  const p = clamp(next, layout.cols, layout.rows);
  if (!fits(layout, p)) return layout;
  return { ...layout, widgets: layout.widgets.map((o) => (o.id === p.id ? p : o)) };
}

/** First free top-left spot for a w×h widget, scanning row by row, or null if full. */
export function freeSpot(layout: Layout, w: number, h: number): { x: number; y: number } | null {
  for (let y = 0; y + h <= layout.rows; y++) {
    for (let x = 0; x + w <= layout.cols; x++) {
      if (fits(layout, { id: "", kind: "", x, y, w, h })) return { x, y };
    }
  }
  return null;
}

export function addWidget(layout: Layout, kind: string, w = 2, h = 2): Layout {
  for (const [tw, th] of [
    [w, h],
    [1, 1],
  ]) {
    const spot = freeSpot(layout, tw, th);
    if (spot) {
      const widget = { id: `${kind}-${Date.now().toString(36)}`, kind, ...spot, w: tw, h: th };
      return { ...layout, widgets: [...layout.widgets, widget] };
    }
  }
  return layout;
}

export function removeWidget(layout: Layout, id: string): Layout {
  return { ...layout, widgets: layout.widgets.filter((w) => w.id !== id) };
}

/**
 * Changes the grid size. Widgets are clamped inside; any that would then
 * overlap another are moved to a free spot, or dropped if there is no room.
 */
export function resizeGrid(layout: Layout, cols: number, rows: number): Layout {
  cols = Math.max(1, Math.min(MAX_GRID, cols));
  rows = Math.max(1, Math.min(MAX_GRID, rows));
  let next: Layout = { cols, rows, widgets: [] };
  for (const widget of layout.widgets) {
    const p = clamp(widget, cols, rows);
    if (fits(next, p)) next = { ...next, widgets: [...next.widgets, p] };
    else {
      const spot = freeSpot(next, p.w, p.h);
      if (spot) next = { ...next, widgets: [...next.widgets, { ...p, ...spot }] };
    }
  }
  return next;
}

/** Which cell a point (relative to the grid's top-left, in pixels) falls into. */
export function cellAt(px: number, py: number, width: number, height: number, layout: Layout) {
  const x = Math.floor((px / width) * layout.cols);
  const y = Math.floor((py / height) * layout.rows);
  return {
    x: Math.max(0, Math.min(layout.cols - 1, x)),
    y: Math.max(0, Math.min(layout.rows - 1, y)),
  };
}

export const DEFAULT_LAYOUT: Layout = {
  cols: 6,
  rows: 4,
  widgets: [
    { id: "clock", kind: "clock", x: 0, y: 0, w: 2, h: 1 },
    { id: "today", kind: "today", x: 2, y: 0, w: 2, h: 2 },
    { id: "tasks", kind: "tasks", x: 4, y: 0, w: 2, h: 2 },
    { id: "calendar", kind: "calendar", x: 0, y: 1, w: 2, h: 2 },
    { id: "music", kind: "music", x: 2, y: 2, w: 2, h: 2 },
    { id: "recent", kind: "recent", x: 4, y: 2, w: 2, h: 2 },
    { id: "quick", kind: "quicknote", x: 0, y: 3, w: 2, h: 1 },
  ],
};
