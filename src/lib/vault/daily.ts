import { joinPath } from "../fs/path";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const DIARY_FOLDER = "Diary";

const pad = (n: number) => String(n).padStart(2, "0");

/** 2026-12-03 */
export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 21:40 */
export function clockTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Diary/2026/12 December/2026-12-03.md */
export function dailyPath(date: Date): string {
  const month = `${pad(date.getMonth() + 1)} ${MONTHS[date.getMonth()]}`;
  return joinPath(DIARY_FOLDER, String(date.getFullYear()), month, `${isoDate(date)}.md`);
}

export function dailyTemplate(date: Date): string {
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long" });
  return `---\ntype: daily\ndate: ${isoDate(date)}\n---\n# ${weekday}, ${isoDate(date)}\n\n`;
}

/**
 * Inserts a "## 21:40" entry heading at the cursor (on its own line) and
 * returns the new text plus where the cursor should go: under the heading.
 */
export function insertStamp(text: string, cursor: number, now: Date) {
  const before = text.slice(0, cursor);
  const after = text.slice(cursor);
  const lead =
    before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const heading = `${lead}## ${clockTime(now)}\n`;
  return { text: before + heading + after, cursor: cursor + heading.length };
}
