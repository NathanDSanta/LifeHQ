import {
  activeTab,
  closeTab,
  cycleTab,
  emptyLayout,
  moveFocus,
  openTab,
  paneCount,
  repairLayout,
  replaceTab,
  split,
} from "./panes";

const note = (path: string) => ({ kind: "note" as const, path });

describe("tabs", () => {
  it("opens a tab after the current one and switches to an open one", () => {
    let l = openTab(emptyLayout(), note("a.md"));
    l = openTab(l, note("b.md"));
    expect(l.columns[0][0].tabs.map((t) => t.path ?? t.kind)).toEqual([
      "dashboard",
      "a.md",
      "b.md",
    ]);
    l = openTab(l, note("a.md"));
    expect(activeTab(l)).toEqual(note("a.md"));
  });
  it("cycles around and closes back to the dashboard", () => {
    let l = openTab(emptyLayout(), note("a.md"));
    expect(activeTab(cycleTab(l, 1))?.kind).toBe("dashboard");
    l = closeTab(closeTab(l));
    expect(activeTab(l)?.kind).toBe("dashboard");
  });
  it("replaces the current tab like :e", () => {
    const l = replaceTab(openTab(emptyLayout(), note("a.md")), note("b.md"));
    expect(l.columns[0][0].tabs.map((t) => t.path ?? t.kind)).toEqual(["dashboard", "b.md"]);
  });
});

describe("splits", () => {
  it("adds columns to the right and rows below, moving the focus", () => {
    let l = split(emptyLayout(), "vertical", note("a.md"));
    expect(l.focus).toEqual({ col: 1, row: 0 });
    l = split(l, "horizontal");
    expect(l.focus).toEqual({ col: 1, row: 1 });
    expect(paneCount(l)).toBe(3);
    expect(activeTab(l)).toEqual(note("a.md"));
  });
  it("moves between windows like <C-w>hjkl", () => {
    let l = split(split(emptyLayout(), "vertical"), "horizontal");
    l = moveFocus(l, "left");
    expect(l.focus).toEqual({ col: 0, row: 0 });
    l = moveFocus(moveFocus(l, "right"), "down");
    expect(l.focus).toEqual({ col: 1, row: 1 });
  });
  it("closes an emptied pane", () => {
    const l = closeTab(split(emptyLayout(), "vertical"));
    expect(paneCount(l)).toBe(1);
    expect(l.focus).toEqual({ col: 0, row: 0 });
  });
  it("repairs broken saved layouts", () => {
    expect(paneCount(repairLayout(null))).toBe(1);
    const fixed = repairLayout({
      columns: [[{ tabs: [note("a.md")], active: 9 }], []],
      focus: { col: 5, row: 2 },
    });
    expect(fixed.focus).toEqual({ col: 0, row: 0 });
    expect(fixed.columns[0][0].active).toBe(0);
  });
});
