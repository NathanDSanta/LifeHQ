import { isoWeek, setField } from "./fields";

describe("note fields", () => {
  it("sets and clears one frontmatter field", () => {
    expect(setField("# Hi", "banner", "a.png")).toBe("---\nbanner: a.png\n---\n# Hi");
    const withType = "---\ntype: book\n---\nText";
    expect(setField(withType, "banner", "b.png")).toBe("---\ntype: book\nbanner: b.png\n---\nText");
    expect(setField(setField(withType, "banner", "b.png"), "banner", null)).toBe(withType);
  });
  it("counts ISO weeks across the new year", () => {
    expect(isoWeek(new Date(2027, 0, 1))).toBe(53);
    expect(isoWeek(new Date(2026, 0, 1))).toBe(1);
  });
});
