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
    expect(l.columns[0][0].tabs.map((t) => t.path ?? t.kind)).toEqual(["today", "a.md", "b.md"]);
    l = openTab(l, note("a.md"));
    expect(activeTab(l)).toEqual(note("a.md"));
  });
  it("cycles around and closes back to today", () => {
    let l = openTab(emptyLayout(), note("a.md"));
    expect(activeTab(cycleTab(l, 1))?.kind).toBe("today");
    l = closeTab(closeTab(l));
    expect(activeTab(l)?.kind).toBe("today");
  });
  it("replaces the current tab", () => {
    const l = replaceTab(openTab(emptyLayout(), note("a.md")), note("b.md"));
    expect(l.columns[0][0].tabs.map((t) => t.path ?? t.kind)).toEqual(["today", "b.md"]);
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
  it("moves between panes", () => {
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

describe("renames and deletes", () => {
  it("follows a renamed folder and closes the tabs of a deleted one", async () => {
    const { closePath, renamePath, keepOnly, closeRightOf } = await import("./panes");
    let l = openTab(emptyLayout(), note("Work/a.md"));
    l = openTab(l, note("Work/b.md"));
    l = openTab(l, note("c.md"));
    l = renamePath(l, "Work", "Old/Work");
    expect(l.columns[0][0].tabs.map((t) => t.path ?? t.kind)).toEqual([
      "today",
      "Old/Work/a.md",
      "Old/Work/b.md",
      "c.md",
    ]);
    l = closePath(l, "Old/Work");
    expect(l.columns[0][0].tabs.map((t) => t.path ?? t.kind)).toEqual(["today", "c.md"]);
    expect(activeTab(l)?.path).toBe("c.md");
    expect(keepOnly(l, 0, 0, 1).columns[0][0].tabs).toHaveLength(1);
    expect(closeRightOf(l, 0, 0, 0).columns[0][0].tabs).toHaveLength(1);
  });

  it("closes a pane whose every tab was deleted", async () => {
    const { closePath } = await import("./panes");
    let l = split(emptyLayout(), "vertical", note("gone.md"));
    l = closePath(l, "gone.md");
    expect(paneCount(l)).toBe(1);
  });

  it("keeps one tab per dashboard, and drops old settings tabs", async () => {
    const { swapTab } = await import("./panes");
    // The first tab shows the first board; switching boards keeps the one tab.
    const start = openTab(emptyLayout(), { kind: "dashboard" });
    let l = swapTab(start, 0, 0, 1, { kind: "dashboard", board: "kitchen" });
    l = openTab(openTab(l, note("a.md")), { kind: "dashboard" });
    expect(l.columns[0][0].tabs.map((t) => t.board ?? t.path ?? t.kind)).toEqual([
      "today",
      "kitchen",
      "a.md",
    ]);
    expect(activeTab(l)?.board).toBe("kitchen");
    l = openTab(l, { kind: "dashboard", board: "home" });
    expect(l.columns[0][0].tabs).toHaveLength(4);
    const saved = JSON.parse(JSON.stringify(l));
    saved.columns[0][0].tabs.push({ kind: "settings" });
    expect(repairLayout(saved).columns[0][0].tabs).toHaveLength(4);
  });
});
