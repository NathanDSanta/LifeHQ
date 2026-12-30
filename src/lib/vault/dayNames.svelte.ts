import { baseName, joinPath } from "../fs/path";

/**
 * How diary notes are named. A format is written as in Obsidian's daily notes, so
 * "YYYY/MMM/Do MMM YY" is "2025/Aug/10th Aug 25", under the Diary folder.
 */

export const DIARY_FOLDER = "Diary";

/** The ones to pick from; the first is the default. Days named any of these ways are found. */
export const DAY_FORMATS = [
  "YYYY/MMM/Do MMM YY",
  "YYYY/MMMM/D MMMM YYYY",
  "YYYY/MM MMMM/YYYY-MM-DD",
  "YYYY-MM-DD",
];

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
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const TOKEN = /\[([^\]]*)\]|YYYY|YY|MMMM|MMM|MM|M|DD|Do|D|dddd|ddd/g;

const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${n}${(!teen && ["", "st", "nd", "rd"][n % 10]) || "th"}`;
}

function write(token: string, date: Date): string {
  const [y, m, d] = [date.getFullYear(), date.getMonth(), date.getDate()];
  switch (token) {
    case "YYYY":
      return String(y);
    case "YY":
      return pad(y % 100);
    case "MMMM":
      return MONTHS[m];
    case "MMM":
      return MONTHS[m].slice(0, 3);
    case "MM":
      return pad(m + 1);
    case "M":
      return String(m + 1);
    case "DD":
      return pad(d);
    case "Do":
      return ordinal(d);
    case "D":
      return String(d);
    case "dddd":
      return WEEKDAYS[date.getDay()];
    default:
      return WEEKDAYS[date.getDay()].slice(0, 3);
  }
}

export function formatDay(format: string, date: Date): string {
  return format.replace(TOKEN, (token, literal?: string) => literal ?? write(token, date));
}

const PATTERNS: Record<string, string> = {
  YYYY: "\\d{4}",
  YY: "\\d{2}",
  MMMM: "[a-z]+",
  MMM: "[a-z]{3}",
  MM: "\\d{2}",
  M: "\\d{1,2}",
  DD: "\\d{2}",
  Do: "\\d{1,2}[a-z]{2}",
  D: "\\d{1,2}",
  dddd: "[a-z]+",
  ddd: "[a-z]{3}",
};

interface Reader {
  pattern: RegExp;
  tokens: string[];
}
const readers = new Map<string, Reader>();

function readerOf(format: string): Reader {
  const kept = readers.get(format);
  if (kept) return kept;
  const tokens: string[] = [];
  let pattern = "";
  let end = 0;
  const plain = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const m of format.matchAll(TOKEN)) {
    pattern += plain(format.slice(end, m.index));
    end = m.index + m[0].length;
    if (m[1] !== undefined) pattern += plain(m[1]);
    else {
      tokens.push(m[0]);
      pattern += `(${PATTERNS[m[0]]})`;
    }
  }
  const reader = { pattern: new RegExp(`^${pattern + plain(format.slice(end))}$`, "i"), tokens };
  readers.set(format, reader);
  return reader;
}

/** The day a name written this way is for: ("Do MMM YY", "10th Aug 25") → "2025-08-10". */
export function readDay(format: string, name: string): string | null {
  const { pattern, tokens } = readerOf(format);
  const found = pattern.exec(name);
  if (!found) return null;
  let [year, month, day] = [0, 0, 0];
  tokens.forEach((token, i) => {
    const text = found[i + 1];
    if (token === "YYYY") year = Number(text);
    else if (token === "YY") year ||= 2000 + Number(text);
    else if (token.startsWith("MMM")) month = monthNumber(text);
    else if (token.startsWith("M")) month = Number(text);
    else if (token.startsWith("D")) day = parseInt(text);
  });
  if (!year || !month || !day) return null;
  // Writing it back catches what doesn't exist or disagrees: 31 June, "2st", a wrong weekday.
  const same = formatDay(format, new Date(year, month - 1, day)).toLowerCase();
  return same === name.toLowerCase() ? isoOf(year, month, day) : null;
}

/** "Aug" and "august" → 8; anything else → 0. */
function monthNumber(name: string): number {
  const low = name.toLowerCase();
  return (
    MONTHS.findIndex((m) => m.toLowerCase() === low || m.slice(0, 3).toLowerCase() === low) + 1
  );
}

/** Why a format can't be used, or null when it can. */
export function formatProblem(format: string): string | null {
  const day = new Date(2026, 10, 23);
  const name = formatDay(format, day);
  const parts = name.split("/");
  if (parts.some((p) => !p.trim() || p.startsWith(".") || /[\\:*?"<>|]/.test(p) || /[. ]$/.test(p)))
    return "Folders and names can't be empty or have \\ : * ? \" < > | in them";
  if (readDay(format, name) !== "2026-11-23")
    return "It needs the day, the month and the year, like YYYY-MM-DD";
  return null;
}

class DayNames {
  /** The format in use, then the ones used before it, so those days are still found. */
  formats = $state.raw<string[]>([DAY_FORMATS[0]]);
  /** The note each day already has, whatever it's called. Kept by the note index. */
  known = $state.raw(new Map<string, string>());

  /** Where a day's note goes when it has none yet. */
  newPath(date: Date): string {
    return joinPath(DIARY_FOLDER, `${formatDay(this.formats[0], date)}.md`);
  }

  /** Where a day's note is. */
  path(date: Date): string {
    const iso = isoOf(date.getFullYear(), date.getMonth() + 1, date.getDate());
    return this.known.get(iso) ?? this.newPath(date);
  }

  /** The day a diary note is for, when its whole name says so. */
  read(path: string): string | null {
    if (!path.startsWith(DIARY_FOLDER + "/") || !path.endsWith(".md")) return null;
    const name = path.slice(DIARY_FOLDER.length + 1, -3);
    for (const format of [...this.formats, ...DAY_FORMATS]) {
      const day = readDay(format, name) ?? readDay(baseName(format), baseName(name));
      if (day) return day;
    }
    return null;
  }

  /** Learns which days have a note. The one named as now wins when a day has two. */
  learn(paths: string[]) {
    const known = new Map<string, string>();
    for (const path of paths) {
      const day = this.read(path);
      if (day && (!known.has(day) || path === this.newPath(new Date(`${day}T12:00`))))
        known.set(day, path);
    }
    this.known = known;
  }

  /** Days whose note is named another way, and what each would be called now. */
  get others(): { from: string; to: string }[] {
    return [...this.known]
      .map(([day, from]) => ({ from, to: this.newPath(new Date(`${day}T12:00`)) }))
      .filter(({ from, to }) => from !== to);
  }

  /** Sorts what's in the diary by date: "10th" after "9th", "Aug" before "Sep". */
  order = (a: { path: string; name: string }, b: { path: string; name: string }): number =>
    this.key(a).localeCompare(this.key(b), undefined, { numeric: true });

  private key({ path, name }: { path: string; name: string }): string {
    const month = monthNumber(name);
    return this.read(path) ?? (month ? pad(month) : name);
  }
}

export const dayNames = new DayNames();
