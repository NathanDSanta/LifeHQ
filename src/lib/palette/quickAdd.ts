import { PRIORITIES } from "../planner/items";
import { formatDuration, parseDuration } from "../vault/duration";
import { findDate } from "./dates";

export type TokenKind = "due" | "length" | "priority" | "skippable" | "project";

export interface Token {
  kind: TokenKind;
  from: number;
  to: number;
}

/** "Finish the lab report friday 2h high" read as a task. */
export interface QuickTask {
  title: string;
  due?: string;
  minutes?: number;
  /** A PRIORITIES id. */
  priority?: string;
  skippable: boolean;
  /** The project's name as typed after "@". */
  project?: string;
  tokens: Token[];
}

const LENGTH =
  /(?<!\w)(?:for )?(\d+(?:[.,]\d+)?h(?:\d{1,2}m?)?|\d{1,3} ?min(?:utes)?|\d{1,3}m)(?!\w)/i;
const LEVEL =
  /(?<!\w)(?:(highest|high|medium|low|lowest) priority|!(highest|high|medium|low|lowest))(?!\w)/i;
const LAST_WORD = /(?<!\w)(highest|high|medium|low|lowest)\s*$/i;
const SKIPPABLE = /(?<!\w)#?skippable(?!\w)/i;
const PROJECT = /(?<!\w)@([\p{L}\d][\p{L}\d_-]*)/u;

/** Reads the day, length, priority and project out of a typed line; `ignore` leaves some as words. */
export function parseQuick(text: string, now: Date, ignore: TokenKind[] = []): QuickTask {
  const task: QuickTask = { title: "", skippable: false, tokens: [] };
  const want = (kind: TokenKind) => !ignore.includes(kind);
  // Found parts are blanked out, so later patterns can't read them again.
  let rest = text;
  const take = (kind: TokenKind, from: number, to: number) => {
    task.tokens.push({ kind, from, to });
    rest = rest.slice(0, from) + " ".repeat(to - from) + rest.slice(to);
  };
  const match = (kind: TokenKind, pattern: RegExp) => {
    const m = want(kind) ? pattern.exec(rest) : null;
    if (m) take(kind, m.index, m.index + m[0].trimEnd().length);
    return m;
  };

  const day = want("due") ? findDate(rest, now) : null;
  if (day) {
    task.due = day.date;
    take("due", day.from, day.to);
  }
  const length = match("length", LENGTH);
  if (length) task.minutes = parseDuration(length[1].replace(/ ?min(utes)?$/i, "m")) ?? undefined;
  task.skippable = !!match("skippable", SKIPPABLE);
  const project = match("project", PROJECT);
  if (project) task.project = project[1];
  // A bare "high" counts only as the last word: "high school essay" keeps its high.
  const level = match("priority", LEVEL) ?? match("priority", LAST_WORD);
  if (level) task.priority = (level[1] ?? level[2]).toLowerCase();

  task.title = rest.replace(/\s+/g, " ").trim();
  task.tokens.sort((a, b) => a.from - b.from);
  return task;
}

/** What to write after "- [ ] ", with the signs the planner reads. */
export function taskText(task: QuickTask): string {
  const parts = [task.title];
  if (task.due) parts.push(`📅 ${task.due}`);
  const sign = PRIORITIES.find((p) => p.id === task.priority)?.sign;
  if (sign) parts.push(sign);
  if (task.minutes) parts.push(`⏱ ${formatDuration(task.minutes)}`);
  if (task.skippable) parts.push("#skippable");
  return parts.join(" ");
}
