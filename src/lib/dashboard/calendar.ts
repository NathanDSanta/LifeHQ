import type { CalendarView } from "../app/settings";
import { dailyPath, isoDate } from "../vault/daily";
import { diaryEntries } from "../vault/diary";
import { findTasks } from "../vault/tasks";

export interface CalendarEvent {
  /** "09:14", or null for all-day items such as tasks due that day. */
  time: string | null;
  text: string;
  path: string;
  done?: boolean;
}

/** The days a view shows around a date. Weeks start on Monday. */
export function viewDays(view: CalendarView, anchor: Date): Date[] {
  if (view === "day") return [startOfDay(anchor)];
  if (view === "month") return monthGrid(anchor);
  const monday = addDays(anchor, -((anchor.getDay() + 6) % 7));
  const count = view === "workweek" ? 5 : 7;
  return Array.from({ length: count }, (_, i) => addDays(monday, i));
}

/** Six full weeks covering the month, so the grid never jumps in height. */
function monthGrid(anchor: Date): Date[] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = addDays(first, -((first.getDay() + 6) % 7));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

/** Moves one page back or forward: a day, a week or a month. */
export function shiftAnchor(view: CalendarView, anchor: Date, step: number): Date {
  if (view === "month") return new Date(anchor.getFullYear(), anchor.getMonth() + step, 1);
  return addDays(anchor, step * (view === "day" ? 1 : 7));
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** The heading over the calendar: "December 2026", "30 Nov – 6 Dec", "Friday 4 December". */
export function viewTitle(view: CalendarView, anchor: Date): string {
  if (view === "month")
    return anchor.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  if (view === "day")
    return anchor.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const days = viewDays(view, anchor);
  const short = (d: Date) => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return `${short(days[0])} – ${short(days.at(-1)!)}`;
}

/**
 * What happened or is due on each day: the time-stamped diary entries ("## 09:14")
 * become timed events, and tasks due that day ("📅 2026-12-04") become all-day items.
 */
export function eventsByDay(
  notes: { path: string; content: string }[],
  days: Date[],
): Map<string, CalendarEvent[]> {
  const byPath = new Map(notes.map((n) => [n.path, n.content]));
  const wanted = new Set(days.map(isoDate));
  const result = new Map<string, CalendarEvent[]>(days.map((d) => [isoDate(d), []]));
  for (const day of days) {
    const path = dailyPath(day);
    const content = byPath.get(path);
    if (content) result.get(isoDate(day))!.push(...diaryEvents(content, path));
  }
  for (const note of notes) {
    for (const task of findTasks(note)) {
      if (task.due && wanted.has(task.due)) {
        result
          .get(task.due)!
          .push({ time: null, text: task.text, path: note.path, done: task.done });
      }
    }
  }
  return result;
}

function diaryEvents(content: string, path: string): CalendarEvent[] {
  return diaryEntries(content)
    .filter((e) => /^\d{1,2}:\d{2}$/.test(e.time))
    .map((e) => ({ time: e.time, text: firstLine(e.text), path }));
}

function firstLine(text: string): string {
  return (
    text
      .split("\n")
      .find((l) => l.trim())
      ?.replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_m, t: string, l: string) => l || t)
      .trim() ?? "Entry"
  );
}

/** Minutes since midnight for "09:14". */
export function minutesOf(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}
