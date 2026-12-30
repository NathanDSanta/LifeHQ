import type { NoteInfo } from "./vault";
import { isoDate } from "./daily";
import { DIARY_FOLDER, dayNames } from "./dayNames.svelte";

/** A Markdown checkbox line, "- [ ] Buy milk", found somewhere in the vault. */
export interface Task {
  path: string;
  line: number;
  text: string;
  done: boolean;
  /**
   * The character in the box: " " to do, "x" done, and the project states in between
   * ("/" in progress, "v" verification…, see Settings → GitHub), "-" cancelled.
   */
  mark: string;
  /** "2026-12-04" when the task says "📅 2026-12-04" (the Obsidian Tasks format). */
  due?: string;
}

const TASK = /^\s*[-*] \[(.)\] (.*)$/;
/** Marks that mean the task is finished: done, or cancelled. */
export const CLOSED_MARKS = "xX-";
const DUE = /\s*📅\s*(\d{4}-\d{2}-\d{2})/;

export function findTasks(note: Pick<NoteInfo, "path" | "content">): Task[] {
  return note.content.split("\n").flatMap((raw, line) => {
    const m = TASK.exec(raw);
    if (!m) return [];
    const due = DUE.exec(m[2])?.[1];
    const text = m[2].replace(DUE, "").trim();
    const task: Task = {
      path: note.path,
      line,
      text,
      done: CLOSED_MARKS.includes(m[1]),
      mark: m[1],
    };
    return [due ? { ...task, due } : task];
  });
}

/** Ticks or unticks the task on one line (a task in another state gets ticked). */
export function toggleTaskLine(content: string, line: number): string {
  const lines = content.split("\n");
  lines[line] = lines[line].replace(/\[(.)\]/, (box) =>
    CLOSED_MARKS.includes(box[1]) ? "[ ]" : "[x]",
  );
  return lines.join("\n");
}

/** Puts a task in another state: the character in its box. */
export function setTaskMark(content: string, line: number, mark: string): string {
  const lines = content.split("\n");
  lines[line] = lines[line].replace(/^(\s*[-*] \[).(\])/, `$1${mark}$2`);
  return lines.join("\n");
}

export function appendTask(content: string, text: string): string {
  const sep = content === "" || content.endsWith("\n") ? "" : "\n";
  return `${content}${sep}- [ ] ${text}\n`;
}

/** The day a diary note is for, from its name: "…/4th Dec 26.md" → "2026-12-04". */
export function diaryDay(path: string): string | null {
  if (!path.startsWith(DIARY_FOLDER + "/")) return null;
  return dayNames.read(path) ?? /(\d{4}-\d{2}-\d{2})\.md$/.exec(path)?.[1] ?? null;
}

export interface TaskGroups {
  overdue: Task[];
  today: Task[];
  upcoming: Task[];
  other: Task[];
  done: Task[];
}

/**
 * Sorts tasks the way the Tasks page shows them. A task belongs to a day when it is due
 * then, or when it was written in that day's diary and has no due date.
 */
export function groupTasks(tasks: Task[], now: Date): TaskGroups {
  const today = isoDate(now);
  const groups: TaskGroups = { overdue: [], today: [], upcoming: [], other: [], done: [] };
  for (const task of tasks) {
    const day = task.due ?? diaryDay(task.path);
    if (task.done) groups.done.push(task);
    else if (day === today) groups.today.push(task);
    else if (task.due && task.due < today) groups.overdue.push(task);
    else if (task.due) groups.upcoming.push(task);
    else groups.other.push(task);
  }
  groups.upcoming.sort((a, b) => a.due!.localeCompare(b.due!));
  return groups;
}
