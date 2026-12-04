import { notesByType } from "./types";

describe("notes by type", () => {
  it("groups by frontmatter type, with untyped notes under note", () => {
    const groups = notesByType([
      { title: "B", content: "---\ntype: person\n---\n" },
      { title: "A", content: '---\ntype: "person"\n---\n' },
      { title: "C", content: "plain" },
    ]);
    expect(groups.map((g) => [g.type, g.notes.map((n) => n.title)])).toEqual([
      ["note", ["C"]],
      ["person", ["A", "B"]],
    ]);
  });
});
