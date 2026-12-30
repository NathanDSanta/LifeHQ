import { feelings, feelingsUsed } from "./feelings";
import { listField, setField } from "./fields";

const day = (fields: string) => `---\ntype: daily\n${fields}date: 2025-08-10\n---\nWords\n`;

describe("how a day felt", () => {
  it("reads the list however Obsidian wrote it", () => {
    for (const written of [
      "feeling:\n  - happy\n  - a bit tired\n",
      "feeling:\n- happy\n- a bit tired\n",
      'feeling: [happy, "a bit tired"]\n',
      "feelings: happy, a bit tired\n",
    ])
      expect(feelings(day(written)).words).toEqual(["happy", "a bit tired"]);
    expect(feelings(day("")).words).toEqual([]);
    expect(feelings("feeling: no properties here")).toEqual({ key: "feeling", words: [] });
  });

  it("writes a list and leaves everything else as it was", () => {
    const old = day("feeling:\n  - happy\n  - tired\n");
    expect(setField(old, "feeling", ["calm"])).toBe(day("feeling:\n  - calm\n"));
    expect(setField(old, "feeling", null)).toBe(day(""));
    expect(setField(old, "feeling", "calm")).toBe(day("feeling: calm\n"));
    const odd = ["yes", "so: so", "#1", "élan"];
    expect(listField(setField("Hi", "feeling", odd), "feeling")).toEqual(odd);
  });

  it("knows the words used most, from the diary only", () => {
    const notes = [
      { path: "Diary/2025/Aug/10th Aug 25.md", content: day("feeling: [calm, happy]\n") },
      { path: "Diary/2025/Aug/11th Aug 25.md", content: day("feeling: [happy]\n") },
      { path: "Book.md", content: day("feeling: [bored]\n") },
    ];
    expect(feelingsUsed(notes)).toEqual(["happy", "calm"]);
  });
});
