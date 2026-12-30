import { MemoryStore } from "../fs/memoryStore";
import { DAY_FORMATS, dayNames, formatDay, formatProblem, readDay } from "./dayNames.svelte";
import { diaryDay } from "./tasks";
import { Vault } from "./vault";

const mine = DAY_FORMATS[0];
const old = "YYYY/MM MMMM/YYYY-MM-DD";

afterEach(() => {
  dayNames.formats = [mine];
  dayNames.known = new Map();
});

describe("diary names", () => {
  it("writes and reads every day of a year in each format", () => {
    for (const format of [...DAY_FORMATS, "[Day] D.M.YY", "gggg dddd, MMMM Do YYYY"]) {
      for (let d = 1; d <= 366; d++) {
        const date = new Date(2024, 0, d, 12);
        const iso = `2024-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        expect(readDay(format, formatDay(format, date))).toBe(iso);
      }
    }
  });

  it("names days as the Obsidian notes are", () => {
    const names = [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map((d) =>
      formatDay("Do", new Date(2025, 7, d)),
    );
    expect(names.join(" ")).toBe("1st 2nd 3rd 4th 11th 12th 13th 21st 22nd 23rd 31st");
    expect(formatDay(mine, new Date(2025, 7, 10))).toBe("2025/Aug/10th Aug 25");
  });

  it("does not take other names for days", () => {
    for (const name of ["2025/Aug/10th Aug 26x", "2025/Jun/31st Jun 25", "2025/Aug/2st Aug 25"])
      expect(readDay(mine, name)).toBeNull();
    // The folder's year and the name's disagree.
    expect(readDay(mine, "2025/Aug/10th Aug 26")).toBeNull();
    expect(diaryDay("Diary/Ideas.md")).toBeNull();
    expect(diaryDay("Books/10th Aug 25.md")).toBeNull();
  });

  it("knows days named the default ways, wherever in the diary they are", () => {
    expect(diaryDay("Diary/2025/Aug/10th Aug 25.md")).toBe("2025-08-10");
    expect(diaryDay("Diary/2026/12 December/2026-12-03.md")).toBe("2026-12-03");
    expect(diaryDay("Diary/old/10th Aug 25.md")).toBe("2025-08-10");
  });

  it("turns down formats that can't name a day", () => {
    expect(formatProblem("YYYY/MMM")).toMatch(/day/);
    expect(formatProblem("Do MMM")).toMatch(/year/);
    expect(formatProblem("YYYY-MM-DD?")).toMatch(/can't/);
    expect(formatProblem("../YYYY-MM-DD")).toMatch(/can't/);
    expect(formatProblem("YYYY//MM-DD")).toMatch(/can't/);
    expect(formatProblem("[Journal]/YY/DD.MM")).toBeNull();
  });

  it("opens the note a day has, and names new ones the current way", () => {
    dayNames.learn(["Diary/2026/12 December/2026-12-03.md", "Diary/Meeting 2026-12-04.md"]);
    expect(dayNames.path(new Date(2026, 11, 3))).toBe("Diary/2026/12 December/2026-12-03.md");
    expect(dayNames.path(new Date(2026, 11, 4))).toBe("Diary/2026/Dec/4th Dec 26.md");
  });

  it("sorts folders and days by date", () => {
    const names = ["Sep", "Apr", "12 December", "2025", "Aug", "Notes"];
    const sorted = names.map((name) => ({ name, path: `Diary/${name}` })).sort(dayNames.order);
    expect(sorted.map((e) => e.name)).toEqual([
      "Apr",
      "Aug",
      "Sep",
      "12 December",
      "2025",
      "Notes",
    ]);
    const days = ["10th Aug 25", "1st Aug 25", "2nd Aug 25"];
    const files = days.map((name) => ({ name, path: `Diary/2025/Aug/${name}.md` }));
    expect(files.sort(dayNames.order).map((e) => e.name)).toEqual([
      "1st Aug 25",
      "2nd Aug 25",
      "10th Aug 25",
    ]);
  });

  it("renames days, their links and nothing else", async () => {
    const store = new MemoryStore({
      "Diary/2026/12 December/2026-12-03.md": "one",
      "Diary/2026/12 December/2026-12-04.md": "after [[2026-12-03]]",
      "Diary/2026/Dec/4th Dec 26.md": "already here",
      "Diary/2026/11 November/2026-11-30.md": "two",
      "Trip.md": "Left on [[2026-12-03|Thursday]], [[2026-11-30]]",
    });
    const vault = new Vault(store);
    dayNames.learn(await vault.allFiles());
    const done = await vault.renameMany([
      ...dayNames.others,
      { from: "Diary/2026/12 December/2026-12-04.md", to: "Diary/2026/Dec/4th Dec 26.md" },
    ]);
    expect(done).toHaveLength(2);
    expect(await vault.allFiles()).toEqual([
      "Diary/2026/12 December/2026-12-04.md",
      "Diary/2026/Dec/3rd Dec 26.md",
      "Diary/2026/Dec/4th Dec 26.md",
      "Diary/2026/Nov/30th Nov 26.md",
      "Trip.md",
    ]);
    expect(await store.read("Trip.md")).toBe("Left on [[3rd Dec 26|Thursday]], [[30th Nov 26]]");
    expect(await store.exists("Diary/2026/11 November")).toBe(false);
  });

  it("reads days in a format used before", () => {
    dayNames.formats = [old, "DD.MM.YYYY"];
    expect(diaryDay("Diary/03.12.2026.md")).toBe("2026-12-03");
  });
});
