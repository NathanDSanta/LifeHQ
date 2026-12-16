import { describe, expect, it } from "vitest";
import { suggestHeadings, suggestTargets } from "./linkTargets";

const sources = {
  notes: [
    { path: "Ideas.md", content: "" },
    { path: "Projects/LifeHQ.md", content: "# LifeHQ\n## Sync plan\ntext\n### Graph view" },
    { path: "Work/Ideas.md", content: "" },
    { path: "People/Ana Ruiz.md", content: "" },
  ],
  files: ["Ideas.md", "Projects/LifeHQ.md", "Attachments/ana.png", "People/Ana Ruiz.md"],
};

describe("link suggestions", () => {
  it("lists everything when nothing is typed yet", () => {
    const labels = suggestTargets(sources, "").map((t) => t.label);
    expect(labels).toContain("LifeHQ");
    expect(labels).toContain("ana.png");
  });

  it("ranks title matches first and offers a new note last", () => {
    const found = suggestTargets(sources, "ana");
    expect(found[0].label).toBe("Ana Ruiz");
    expect(found.at(-1)).toMatchObject({ kind: "new", insert: "ana" });
  });

  it("uses the path when two notes share a title", () => {
    const ideas = suggestTargets(sources, "ideas").filter((t) => t.label === "Ideas");
    expect(ideas.map((t) => t.insert).sort()).toEqual(["Ideas", "Work/Ideas"]);
  });

  it("offers no new note when the name already exists", () => {
    expect(suggestTargets(sources, "lifehq").some((t) => t.kind === "new")).toBe(false);
  });

  it("matches letters in order, like the note search", () => {
    expect(suggestTargets(sources, "lhq")[0].label).toBe("LifeHQ");
  });

  it("lists a note's headings after #", () => {
    const content = sources.notes[1].content;
    expect(suggestHeadings(content, "LifeHQ", "").map((h) => h.insert)).toEqual([
      "LifeHQ#LifeHQ",
      "LifeHQ#Sync plan",
      "LifeHQ#Graph view",
    ]);
    expect(suggestHeadings(content, "LifeHQ", "gra")).toHaveLength(1);
  });
});
