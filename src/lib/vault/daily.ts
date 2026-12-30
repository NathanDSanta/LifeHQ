import { dayNames } from "./dayNames.svelte";

const pad = (n: number) => String(n).padStart(2, "0");

/** 2026-12-03 */
export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** How people name a day: "Today", "Friday" for the week ahead, "5 Jan" beyond it. */
export function dayLabel(iso: string, now = new Date()): string {
  const day = new Date(`${iso}T12:00`);
  const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const away = Math.round((day.getTime() - noon.getTime()) / 86_400_000);
  if (away >= -1 && away <= 1) return ["Yesterday", "Today", "Tomorrow"][away + 1];
  if (away > 1 && away < 7) return day.toLocaleDateString(undefined, { weekday: "long" });
  return day.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(day.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  });
}

/** 21:40 */
export function clockTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The note for a day: the one it has, or where it will be, like Diary/2026/Dec/3rd Dec 26.md. */
export function dailyPath(date: Date): string {
  return dayNames.path(date);
}

export function dailyTemplate(date: Date): string {
  return `---\ntype: daily\ndate: ${isoDate(date)}\n---\n`;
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
