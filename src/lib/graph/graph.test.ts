import { describe, expect, it } from "vitest";
import { buildGraph, neighboursOf } from "./graph";
import { createLayout, settle } from "./layout";
import { graphOf, timeline } from "./timeline";

const notes = [
  { path: "Ideas.md", content: "See [[LifeHQ]] and [[Someday]]" },
  { path: "Projects/LifeHQ.md", content: "Back to [[Ideas]]. Uses [[Sync]]." },
  { path: "Projects/Sync.md", content: "" },
  { path: "Diary/2026-12-09.md", content: "nothing linked" },
];
const titles = new Map(
  notes.map((n) => [n.path.replace(/^.*\//, "").replace(/\.md$/, "").toLowerCase(), n.path]),
);
const resolve = (t: string) => titles.get(t.toLowerCase()) ?? null;

describe("graph", () => {
  it("joins notes that link, once per pair", () => {
    const g = buildGraph(notes, resolve, { missing: false, orphans: false });
    expect(g.links).toHaveLength(2);
    expect(g.nodes.map((n) => n.id).sort()).toEqual([
      "Ideas.md",
      "Projects/LifeHQ.md",
      "Projects/Sync.md",
    ]);
    expect(g.nodes.find((n) => n.id === "Projects/LifeHQ.md")).toMatchObject({
      group: "Projects",
      degree: 2,
    });
  });

  it("can show orphans and links to notes that do not exist yet", () => {
    const g = buildGraph(notes, resolve, { missing: true, orphans: true });
    expect(g.nodes.some((n) => n.label === "Someday" && !n.path)).toBe(true);
    expect(g.nodes.some((n) => n.id === "Diary/2026-12-09.md")).toBe(true);
  });

  it("builds a local graph around one note", () => {
    const one = buildGraph(notes, resolve, {
      missing: false,
      orphans: false,
      focus: { path: "Projects/Sync.md", depth: 1 },
    });
    expect(one.nodes.map((n) => n.id).sort()).toEqual(["Projects/LifeHQ.md", "Projects/Sync.md"]);
    const two = buildGraph(notes, resolve, {
      missing: false,
      orphans: false,
      focus: { path: "Projects/Sync.md", depth: 2 },
    });
    expect(two.nodes).toHaveLength(3);
  });

  it("finds a node's neighbours", () => {
    const g = buildGraph(notes, resolve, { missing: false, orphans: false });
    expect([...neighboursOf(g, "Ideas.md")].sort()).toEqual(["Ideas.md", "Projects/LifeHQ.md"]);
  });
});

describe("graph layout", () => {
  it("settles with linked notes closer than unlinked ones", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const links = [
      { source: "a", target: "b" },
      { source: "b", target: "c" },
      { source: "d", target: "e" },
    ];
    const layout = createLayout(ids, links);
    settle(layout);
    const p = layout.byId;
    const dist = (x: string, y: string) =>
      Math.hypot(p.get(x)!.x - p.get(y)!.x, p.get(x)!.y - p.get(y)!.y);
    expect(dist("a", "b")).toBeLessThan(dist("a", "e"));
    expect(dist("d", "e")).toBeLessThan(dist("d", "a"));
    for (const point of layout.points) expect(Number.isFinite(point.x)).toBe(true);
  });

  it("keeps old positions when the graph changes", () => {
    const first = createLayout(["a", "b"], [{ source: "a", target: "b" }]);
    settle(first);
    const second = createLayout(["a", "b", "c"], [], first);
    expect(second.byId.get("a")!.x).toBe(first.byId.get("a")!.x);
  });

  it("copes with many nodes on top of each other", () => {
    const ids = Array.from({ length: 50 }, (_, i) => `n${i}`);
    const layout = createLayout(ids, []);
    for (const p of layout.points) p.x = p.y = 0;
    settle(layout, 50);
    for (const point of layout.points) expect(Number.isFinite(point.x)).toBe(true);
  });
});

describe("graph timeline", () => {
  const graph = buildGraph(notes, resolve, { missing: true, orphans: true });

  it("puts notes in the order they were made, and missing ones with their first link", () => {
    const order = timeline(graph, [...notes.slice(0, 3), notes[3]], {
      "Ideas.md": Date.parse("2026-12-20"),
      "Projects/LifeHQ.md": Date.parse("2026-12-01"),
      "Diary/2026-12-09.md": Date.parse("2026-12-25"),
    });
    expect(order.map((m) => m.id)).toEqual([
      "Projects/LifeHQ.md",
      "Projects/Sync.md",
      "Diary/2026-12-09.md",
      "Ideas.md",
      "missing:someday",
    ]);
  });

  it("copes when nothing is known, and grows link by link", () => {
    const order = timeline(graph, [{ path: "Ideas.md", content: "" }], {});
    expect(order).toHaveLength(graph.nodes.length);
    expect(order.every((m) => Number.isFinite(m.at))).toBe(true);
    const some = graphOf(graph, new Set(["Ideas.md", "Projects/LifeHQ.md"]));
    expect(some.links).toHaveLength(1);
    expect(some.nodes.map((n) => n.degree)).toEqual([1, 1]);
  });
});
