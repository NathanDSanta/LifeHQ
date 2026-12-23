import { isoDate } from "../vault/daily";

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = `(${MONTHS.join("|")})[a-z]*`;

/** The ways to say a day, each with how to read it. Short day names need "on", "by" or "next". */
const FORMS: [RegExp, (m: RegExpExecArray, today: Date) => Date | null][] = [
  [/(\d{4})-(\d{2})-(\d{2})/, (m) => real(+m[1], +m[2] - 1, +m[3])],
  [/(?:today|tonight)/, (_, t) => t],
  [/(?:tomorrow|tmrw)/, (_, t) => shift(t, 1)],
  [/yesterday/, (_, t) => shift(t, -1)],
  [/in (\d{1,3}) days?/, (m, t) => shift(t, +m[1])],
  [/in (\d{1,2}) weeks?/, (m, t) => shift(t, +m[1] * 7)],
  [
    new RegExp(`(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${MONTH}`),
    (m, t) => coming(t, month(m[2]), +m[1]),
  ],
  [new RegExp(`${MONTH} (\\d{1,2})(?:st|nd|rd|th)?`), (m, t) => coming(t, month(m[1]), +m[2])],
  [new RegExp(`(?:next |this )?(${DAYS.join("|")})`), (m, t) => weekday(t, m[1])],
  [/(?:next|this) (sun|mon|tue|wed|thu|fri|sat)/, (m, t) => weekday(t, m[1])],
];

const PATTERNS = FORMS.map(
  ([form, read]) =>
    [new RegExp(`(?<![\\w#@])(?:(?:by|on|due) )?${lift(form)}(?!\\w)`, "i"), read] as const,
);
const SHORT = /(?<![\w#@])(?:by|on|due) (sun|mon|tue|wed|thu|fri|sat)(?!\w)/i;

/** The first day named in a text, and where. */
export function findDate(
  text: string,
  now: Date,
): { from: number; to: number; date: string } | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (const [pattern, read] of [
    ...PATTERNS,
    [SHORT, (m: RegExpExecArray, t: Date) => weekday(t, m[1])] as const,
  ]) {
    const match = pattern.exec(text);
    const date = match && read(lower(match), today);
    if (match && date)
      return { from: match.index, to: match.index + match[0].length, date: isoDate(date) };
  }
  return null;
}

function lift(form: RegExp): string {
  return `(?:${form.source})`;
}

function lower(match: RegExpExecArray): RegExpExecArray {
  return match.map((part) => part?.toLowerCase()) as unknown as RegExpExecArray;
}

function shift(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function month(name: string): number {
  return MONTHS.indexOf(name.slice(0, 3));
}

/** A real day, or null for the likes of 31 February. */
function real(year: number, m: number, day: number): Date | null {
  const date = new Date(year, m, day);
  return date.getMonth() === m && date.getDate() === day ? date : null;
}

/** That day this year, or next year when it has passed. */
function coming(today: Date, m: number, day: number): Date | null {
  const date = real(today.getFullYear(), m, day);
  return date && date < today ? real(today.getFullYear() + 1, m, day) : date;
}

/** The next such day; today's own name means a week from now. */
function weekday(today: Date, name: string): Date {
  const wanted = DAYS.findIndex((d) => d.startsWith(name.slice(0, 3)));
  return shift(today, ((wanted - today.getDay() + 6) % 7) + 1);
}
