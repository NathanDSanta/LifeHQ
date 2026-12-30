import { addDays } from "../dashboard/calendar";
import { clockTime, isoDate } from "../vault/daily";
import { findTasks } from "../vault/tasks";
import { taskMeta, taskTitle } from "./items";
import type { Block, Fixed } from "./schedule";

/** One thing on a day of the calendar. */
export interface DayItem {
  key: string;
  title: string;
  /** "09:00", or "" for all day. */
  time: string;
  kind: "fixed" | "task" | "hobby" | "project";
  done?: boolean;
  /** The note it's written in. */
  path?: string;
  line?: number;
}

/** All-day events are plain dates, which are days here and not midnight in London. */
const moment = (when: string) => new Date(when.length === 10 ? `${when}T00:00` : when);

/**
 * What's on each day from `from` up to `to`: events, the plan, and tasks with a date that
 * the plan doesn't already have. Days with nothing are left out.
 */
export function itemsByDay(
  source: { events: Fixed[]; blocks: Block[]; notes: { path: string; content: string }[] },
  from: Date,
  to: Date,
): Map<string, DayItem[]> {
  const days = new Map<string, DayItem[]>();
  const add = (iso: string, item: DayItem) => {
    const list = days.get(iso);
    if (list) list.push(item);
    else days.set(iso, [item]);
  };
  for (const e of source.events) {
    const [start, end] = [moment(e.start), moment(e.end)];
    if (start >= to || (end <= from && start < from)) continue;
    let day = addDays(start > from ? start : from, 0);
    // An event that takes no time still belongs to its day.
    do {
      const first = day.toDateString() === start.toDateString();
      add(isoDate(day), {
        key: `f:${e.id}`,
        title: e.title,
        time: e.allDay || !first ? "" : clockTime(start),
        kind: "fixed",
      });
      day = addDays(day, 1);
    } while (day < end && day < to);
  }
  const planned = new Set<string>();
  for (const b of source.blocks) {
    if (b.kind === "trip" || b.kind === "ready") continue;
    if (b.path && b.line !== undefined) planned.add(`${b.path}:${b.line}`);
    const start = new Date(b.start);
    if (start < from || start >= to) continue;
    const { path, line, kind, title } = b;
    add(isoDate(start), { key: b.id, title, time: clockTime(start), kind, path, line });
  }
  const [first, last] = [isoDate(from), isoDate(to)];
  for (const task of source.notes.flatMap(findTasks)) {
    const day = taskMeta(task.text).on ?? task.due;
    const key = `${task.path}:${task.line}`;
    if (!day || day < first || day >= last || planned.has(key)) continue;
    const { path, line, done } = task;
    add(day, { key, title: taskTitle(task.text), time: "", kind: "task", done, path, line });
  }
  for (const list of days.values()) list.sort((a, b) => a.time.localeCompare(b.time));
  return days;
}
