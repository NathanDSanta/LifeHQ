import { addDays } from "../dashboard/calendar";
import { isoDate } from "../vault/daily";

/** What was done on a project on one day. */
export interface DayWork {
  day: Date;
  commits: number;
  minutes: number;
}

/** The last days of a project, oldest first and today last. */
export function workByDay(
  commits: { date: string }[],
  sessions: { start: string; minutes: number }[],
  today: Date,
  count: number,
): DayWork[] {
  const days = Array.from({ length: count }, (_, i) => ({
    day: addDays(today, i - count + 1),
    commits: 0,
    minutes: 0,
  }));
  const byIso = new Map(days.map((d) => [isoDate(d.day), d]));
  const on = (when: string) => byIso.get(isoDate(new Date(when)));
  for (const c of commits) {
    const day = on(c.date);
    if (day) day.commits++;
  }
  for (const s of sessions) {
    const day = on(s.start);
    if (day) day.minutes += s.minutes;
  }
  return days;
}
