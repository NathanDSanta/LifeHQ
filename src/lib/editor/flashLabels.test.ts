import { blockStarts, findMatches, labelMatches, nextMatch } from "./flashLabels";

describe("flash", () => {
  const text = "an apple and a banana";

  it("uses smart case", () => {
    expect(findMatches("Ana ana", "ana")).toHaveLength(2);
    expect(findMatches("Ana ana", "Ana")).toHaveLength(1);
  });
  it("labels the nearest matches first and never with a letter that continues a match", () => {
    const matches = findMatches(text, "an");
    const labelled = labelMatches(text, matches, 20);
    expect(labelled[0].from).toBe(18);
    const next = new Set(matches.map((m) => text[m.to]));
    expect(labelled.every((m) => !next.has(m.label))).toBe(true);
  });
  it("finds blocks to jump to with S", () => {
    const doc = "# Title\n\nPara one\nstill para\n- item\n  - nested";
    const starts = blockStarts(doc).map((s) => doc.slice(s.from, s.from + 4));
    expect(starts).toEqual(["# Ti", "Para", "- it", "- ne"]);
  });
  it("wraps n and N around the note", () => {
    expect(nextMatch(text, "an", 18)).toBe(0);
    expect(nextMatch(text, "an", 0, true)).toBe(18);
    expect(nextMatch(text, "zz", 0)).toBeNull();
  });
});
