import { addWidget, cellAt, freeSpot, place, resizeGrid, type Layout } from "./grid";

const base = (): Layout => ({
  cols: 4,
  rows: 3,
  widgets: [
    { id: "a", kind: "clock", x: 0, y: 0, w: 2, h: 1 },
    { id: "b", kind: "tasks", x: 2, y: 0, w: 2, h: 2 },
  ],
});

describe("dashboard grid", () => {
  it("moves a widget into free space", () => {
    const next = place(base(), { id: "a", kind: "clock", x: 0, y: 2, w: 2, h: 1 });
    expect(next.widgets[0]).toMatchObject({ x: 0, y: 2 });
  });

  it("refuses a move that would overlap", () => {
    const layout = base();
    expect(place(layout, { id: "a", kind: "clock", x: 1, y: 0, w: 2, h: 1 })).toBe(layout);
  });

  it("clamps a resize to the grid edge", () => {
    const layout = { ...base(), widgets: [base().widgets[0]] };
    const next = place(layout, { id: "a", kind: "clock", x: 1, y: 1, w: 9, h: 9 });
    expect(next.widgets[0]).toMatchObject({ x: 0, y: 0, w: 4, h: 3 });
  });

  it("finds the first free spot row by row", () => {
    expect(freeSpot(base(), 2, 1)).toEqual({ x: 0, y: 1 });
  });

  it("adds a widget where there is room", () => {
    const next = addWidget(base(), "music", 2, 2);
    expect(next.widgets.at(-1)).toMatchObject({ kind: "music", x: 0, y: 1, w: 2, h: 2 });
  });

  it("re-flows widgets when the grid shrinks", () => {
    const next = resizeGrid(base(), 2, 3);
    expect(next.widgets.map((w) => [w.id, w.x, w.y])).toEqual([
      ["a", 0, 0],
      ["b", 0, 1],
    ]);
  });

  it("maps pixels to cells", () => {
    expect(cellAt(399, 0, 400, 300, base())).toEqual({ x: 3, y: 0 });
  });
});
