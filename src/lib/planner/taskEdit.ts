import { formatDuration } from "../vault/duration";
import { PRIORITIES } from "./items";

/** Changes to the signs on one task line; null (or false) takes a sign away. */
export interface TaskEdit {
  due?: string | null;
  /** The day to do it (⏳). */
  on?: string | null;
  minutes?: number | null;
  /** A PRIORITIES id. */
  priority?: string;
  skippable?: boolean;
}

const DUE = /\s*📅\s*\d{4}-\d{2}-\d{2}/gu;
const ON = /\s*⏳️?\s*\d{4}-\d{2}-\d{2}/gu;
const LENGTH = /\s*⏱️?\s*(?:\d+(?:[.,]\d+)?\s*h(?:\s*\d+\s*m?)?|\d+\s*m(?:in)?)/giu;
const PRIORITY = /\s*(?:🔺|⏫|🔼|🔽|⏬)/gu;
const SKIPPABLE = /\s*#skippable\b/gi;

/** The task line with other signs, everything else as it was. */
export function editTaskLine(raw: string, edit: TaskEdit): string {
  let line = raw;
  const set = (pattern: RegExp, sign: string | null) => {
    line = line.replace(pattern, "").trimEnd();
    if (sign) line += ` ${sign}`;
  };
  if (edit.due !== undefined) set(DUE, edit.due && `📅 ${edit.due}`);
  if (edit.on !== undefined) set(ON, edit.on && `⏳ ${edit.on}`);
  if (edit.minutes !== undefined)
    set(LENGTH, edit.minutes ? `⏱ ${formatDuration(edit.minutes)}` : null);
  if (edit.priority !== undefined)
    set(PRIORITY, PRIORITIES.find((p) => p.id === edit.priority)?.sign || null);
  if (edit.skippable !== undefined) set(SKIPPABLE, edit.skippable ? "#skippable" : null);
  return line;
}
