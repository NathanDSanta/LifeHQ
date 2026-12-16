import { bannerInfo, isoWeek, setField, wantsBanner } from "./banner";

describe("banners", () => {
  it("dresses diary notes with the date, week and day of the year", () => {
    const info = bannerInfo("Diary/2026/12 December/2026-12-04.md", "", new Date(2026, 11, 4));
    expect(info.day).toMatchObject({ dayNumber: 4, week: 49, dayOfYear: 338, isToday: true });
  });
  it("reads the image, icon and type of other notes", () => {
    const info = bannerInfo(
      "People/Ana Ruiz.md",
      "---\ntype: person\nbanner: https://x/y.jpg\n---\n",
    );
    expect(info).toMatchObject({
      title: "Ana Ruiz",
      type: "person",
      icon: "",
      typeIcon: "person",
      image: "https://x/y.jpg",
      crumbs: ["People"],
    });
  });
  it("follows the banners setting", () => {
    expect(wantsBanner("daily", "Notes/a.md", "")).toBe(false);
    expect(wantsBanner("daily", "Notes/a.md", "---\nbanner: a.png\n---\n")).toBe(true);
    expect(wantsBanner("off", "Diary/2026/12 December/2026-12-04.md", "")).toBe(false);
  });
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
