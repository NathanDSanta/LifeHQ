import { noteTitle } from "../fs/path";
import { parseNote } from "../vault/frontmatter";
import { parseDuration, parseRange } from "../vault/duration";
import { inProject, projectFolder } from "../projects/folder";
import { findTasks } from "../vault/tasks";

/**
 * What the planner puts in your week, read from your notes:
 *
 * - **Tasks** with a due date (📅) or a day to do them (⏳), anywhere in the vault:
 *   `- [ ] Write the report 📅 2026-12-20 ⏫ ⏱ 2h #skippable`
 * - **Hobbies**, one `##` heading each in a note with `type: hobbies`, with lines like
 *   `- weekly: 3h` under the heading.
 * - **Projects** (`type: project`) that ask for time each week (`weekly: 4h`). Tasks in a
 *   project's notes, or linking to it, are that project's tasks.
 */

export const PRIORITIES = [
  { id: "highest", label: "Highest", sign: "🔺", value: 5 },
  { id: "high", label: "High", sign: "⏫", value: 4 },
  { id: "medium", label: "Medium", sign: "🔼", value: 3 },
  { id: "normal", label: "Normal", sign: "", value: 2 },
  { id: "low", label: "Low", sign: "🔽", value: 1 },
  { id: "lowest", label: "Lowest", sign: "⏬", value: 0 },
] as const;

export const NORMAL = 2;

export type Daypart = "morning" | "afternoon" | "evening";

/** Minutes after midnight each part of the day covers. */
export const DAYPARTS: Record<Daypart, [number, number]> = {
  morning: [6 * 60, 12 * 60],
  afternoon: [12 * 60, 18 * 60],
  evening: [18 * 60, 24 * 60],
};

export interface Item {
  id: string;
  kind: "task" | "hobby" | "project";
  title: string;
  path: string;
  line?: number;
  /** 0 (lowest) to 5 (highest). */
  priority: number;
  /** When it doesn't fit, leave it out instead of squeezing it in. */
  skippable: boolean;
  /** Tasks: how long they take. Hobbies and projects: how long each week. */
  minutes: number;
  /** The shortest and longest block it is split into. */
  session: { min: number; max: number };
  /** Tasks: the day they are due. */
  due?: string;
  /** Tasks: the day you said you'd do them (⏳). */
  on?: string;
  /** Preferred parts of the day; empty means any. */
  when: Daypart[];
  /** Allowed weekdays, 1 (Monday) to 7; empty means any. */
  days: number[];
  /** A place note it happens at (a hobby at the gym), so the trip is planned too. */
  place?: string;
  /** The project note it belongs to. */
  project?: string;
  /** Shown in the calendar event: the hobby's description, a project's next tasks. */
  note?: string;
}

const SIGN = /🔺|⏫|🔼|🔽|⏬/u;
const ESTIMATE = /⏱️?\s*(\d+(?:[.,]\d+)?\s*h(?:\s*\d+\s*m?)?|\d+\s*m(?:in)?)/iu;
const SCHEDULED = /⏳️?\s*(\d{4}-\d{2}-\d{2})/u;
const SKIPPABLE = /(^|\s)#skippable\b/i;
const LINK = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g;

interface NoteText {
  path: string;
  content: string;
}

/** Every task, hobby and project in the vault that asks for time. */
export function readItems(notes: NoteText[], taskMinutes: number): Item[] {
  const byTitle = titleIndex(notes);
  const projects = notes.filter((n) => typeOf(n.content) === "project");
  const projectPaths = new Map(projects.map((p) => [p.path, projectFolder(p.path, notes)]));
  const items: Item[] = [];
  for (const note of notes) {
    items.push(...taskItems(note, taskMinutes, byTitle, projectPaths));
    if (typeOf(note.content) === "hobbies") {
      for (const hobby of readHobbies(note.content)) {
        const item = hobbyItem(note.path, hobby, byTitle);
        if (item) items.push(item);
      }
    }
  }
  for (const project of projects) {
    const item = projectItem(project, notes, byTitle);
    if (item) items.push(item);
  }
  return items;
}

/** Task signs as the Tasks page and the planner read them. */
export function taskMeta(raw: string) {
  const sign = SIGN.exec(raw)?.[0];
  const priority = PRIORITIES.find((p) => p.sign && p.sign === sign)?.value ?? NORMAL;
  const estimate = ESTIMATE.exec(raw)?.[1];
  return {
    priority,
    minutes: estimate ? parseDuration(estimate.replace(/\s+/g, "")) : null,
    on: SCHEDULED.exec(raw)?.[1],
    skippable: SKIPPABLE.test(raw),
  };
}

/** A task's words without the planner's signs. */
export function taskTitle(text: string): string {
  return text
    .replace(new RegExp(SIGN.source, "gu"), "")
    .replace(new RegExp(ESTIMATE.source, "giu"), "")
    .replace(new RegExp(SCHEDULED.source, "gu"), "")
    .replace(/(^|\s)#skippable\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function taskItems(
  note: NoteText,
  taskMinutes: number,
  byTitle: Map<string, string>,
  projects: Map<string, string | null>,
): Item[] {
  const lines = note.content.split("\n");
  const owner = [...projects].find(([path, folder]) => inProject(note.path, path, folder))?.[0];
  return findTasks(note).flatMap((task) => {
    const meta = taskMeta(lines[task.line]);
    // Tasks waiting on a review (or in any state past "in progress") don't need time.
    if (task.done || !" /".includes(task.mark) || (!task.due && !meta.on)) return [];
    const title = taskTitle(task.text);
    const minutes = meta.minutes ?? taskMinutes;
    const linked = [...task.text.matchAll(LINK)]
      .map((m) => byTitle.get(m[1].trim().toLowerCase()))
      .find((path) => path && projects.has(path));
    const item: Item = {
      id: `t-${hash(`${note.path}\n${title}`)}`,
      kind: "task",
      title,
      path: note.path,
      line: task.line,
      priority: meta.priority,
      skippable: meta.skippable,
      minutes,
      // Long tasks are split into blocks of up to two hours.
      session: { min: Math.min(30, minutes), max: Math.max(Math.min(120, minutes), 30) },
      due: task.due,
      on: meta.on,
      when: [],
      days: [],
      project: owner ?? linked,
    };
    return [item];
  });
}

// ---- Hobbies ---------------------------------------------------------------------------

export interface Hobby {
  name: string;
  /** The line of its `##` heading. */
  line: number;
  description: string;
  weekly: number | null;
  session: { min: number; max: number } | null;
  priority: number;
  skippable: boolean;
  when: Daypart[];
  days: number[];
  place?: string;
  project?: string;
}

export const HOBBY_FIELDS = [
  "weekly",
  "session",
  "priority",
  "skippable",
  "when",
  "days",
  "place",
  "project",
] as const;
export type HobbyField = (typeof HOBBY_FIELDS)[number];

const FIELD = /^\s*[-*]\s+([a-z]+):\s*(.*)$/i;

/** The hobbies in a hobbies note: one per `##` heading. */
export function readHobbies(content: string): Hobby[] {
  return sections(content).map(({ name, line, lines }) => {
    const fields: Partial<Record<HobbyField, string>> = {};
    const description: string[] = [];
    for (const text of lines) {
      const match = FIELD.exec(text);
      const key = match?.[1].toLowerCase() as HobbyField | undefined;
      if (key && HOBBY_FIELDS.includes(key)) fields[key] = match![2].trim();
      else description.push(text);
    }
    return {
      name,
      line,
      description: description.join("\n").trim(),
      weekly: fields.weekly ? parseDuration(fields.weekly) : null,
      session: fields.session ? parseRange(fields.session) : null,
      priority: readPriority(fields.priority ?? ""),
      skippable: readYes(fields.skippable ?? "yes"),
      when: readDayparts(fields.when ?? ""),
      days: readDays(fields.days ?? ""),
      place: linkTarget(fields.place ?? ""),
      project: linkTarget(fields.project ?? ""),
    };
  });
}

function hobbyItem(path: string, hobby: Hobby, byTitle: Map<string, string>): Item | null {
  if (!hobby.weekly) return null;
  const session = hobby.session ?? defaultSession(hobby.weekly);
  return {
    id: `h-${hash(`${path}\n${hobby.name}`)}`,
    kind: "hobby",
    title: hobby.name,
    path,
    line: hobby.line,
    priority: hobby.priority,
    skippable: hobby.skippable,
    minutes: hobby.weekly,
    session,
    when: hobby.when,
    days: hobby.days,
    place: hobby.place ? byTitle.get(hobby.place.toLowerCase()) : undefined,
    project: hobby.project ? byTitle.get(hobby.project.toLowerCase()) : undefined,
    note: hobby.description.split("\n")[0] || undefined,
  };
}

function projectItem(
  project: NoteText,
  notes: NoteText[],
  byTitle: Map<string, string>,
): Item | null {
  const { fields } = parseNote(project.content);
  const weekly = parseDuration(clean(fields.weekly ?? ""));
  if (!weekly || /^(done|paused|archived)$/i.test(clean(fields.status ?? ""))) return null;
  const name = clean(fields.name ?? "") || noteTitle(project.path);
  const open = projectTasks(project.path, notes, byTitle).slice(0, 5);
  return {
    id: `p-${hash(project.path)}`,
    kind: "project",
    title: name,
    path: project.path,
    priority: readPriority(clean(fields.priority ?? "")),
    skippable: readYes(clean(fields.skippable ?? "yes")),
    minutes: weekly,
    session: parseRange(clean(fields.session ?? "")) ?? defaultSession(weekly),
    when: readDayparts(clean(fields.when ?? "")),
    days: readDays(clean(fields.days ?? "")),
    note: open.length ? `Next: ${open.join("; ")}` : undefined,
  };
}

/** A project's open tasks: the ones in its notes and the ones elsewhere that link to it. */
export function projectTasks(
  path: string,
  notes: NoteText[],
  byTitle = titleIndex(notes),
): string[] {
  const title = noteTitle(path).toLowerCase();
  const folder = projectFolder(path, notes);
  return notes.flatMap((note) =>
    findTasks(note)
      .filter((task) => !task.done)
      .filter(
        (task) =>
          inProject(note.path, path, folder) ||
          [...task.text.matchAll(LINK)].some(
            (m) =>
              byTitle.get(m[1].trim().toLowerCase()) === path ||
              m[1].trim().toLowerCase() === title,
          ),
      )
      .map((task) => taskTitle(task.text).replace(LINK, (_, target) => target)),
  );
}

/** Sessions for a weekly amount when the note doesn't say: about three a week. */
function defaultSession(weekly: number): { min: number; max: number } {
  const max = Math.min(120, Math.max(30, Math.ceil(weekly / 3 / 15) * 15));
  return { min: Math.min(30, max), max };
}

/** `## Name` sections of a note, with the lines under each heading. */
export function sections(
  content: string,
): { name: string; line: number; end: number; lines: string[] }[] {
  const lines = content.split("\n");
  const result: { name: string; line: number; end: number; lines: string[] }[] = [];
  const bodyStart = frontmatterEnd(lines);
  for (let i = bodyStart; i < lines.length; i++) {
    const heading = /^##\s+(.+?)\s*#*\s*$/.exec(lines[i]);
    if (!heading) continue;
    if (result.length) result.at(-1)!.end = i;
    result.push({ name: heading[1], line: i, end: lines.length, lines: [] });
  }
  for (const section of result) section.lines = lines.slice(section.line + 1, section.end);
  return result;
}

function frontmatterEnd(lines: string[]): number {
  if (lines[0]?.trim() !== "---") return 0;
  const end = lines.indexOf("---", 1);
  return end === -1 ? 0 : end + 1;
}

export function readPriority(text: string): number {
  const value = text.trim().toLowerCase();
  return PRIORITIES.find((p) => p.id === value || (p.sign && p.sign === value))?.value ?? NORMAL;
}

export function priorityLabel(value: number): string {
  return PRIORITIES.find((p) => p.value === value)?.label ?? "Normal";
}

function readYes(text: string): boolean {
  return /^(yes|y|true|on|1)$/i.test(text.trim());
}

function readDayparts(text: string): Daypart[] {
  return text
    .toLowerCase()
    .split(/[,\s]+/)
    .map((word) => word.replace(/s$/, ""))
    .filter((word): word is Daypart => word in DAYPARTS);
}

const DAY_NAMES = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** "mon, wed", "weekends", "weekdays" → weekday numbers, Monday = 1. */
export function readDays(text: string): number[] {
  const days = new Set<number>();
  for (const word of text
    .toLowerCase()
    .split(/[,\s]+/)
    .filter(Boolean)) {
    if (word.startsWith("weekend")) [6, 7].forEach((d) => days.add(d));
    else if (word.startsWith("weekday")) [1, 2, 3, 4, 5].forEach((d) => days.add(d));
    else {
      const index = DAY_NAMES.indexOf(word.slice(0, 3));
      if (index >= 0) days.add(index + 1);
    }
  }
  return [...days].sort();
}

function linkTarget(text: string): string | undefined {
  const value = text.trim();
  if (!value) return undefined;
  return /^\[\[([^\]|#]+)/.exec(value)?.[1].trim() ?? value;
}

function typeOf(content: string): string {
  return clean(parseNote(content).fields.type ?? "").toLowerCase();
}

/** Note titles (lower case) to paths, for [[links]] by name. */
function titleIndex(notes: NoteText[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const note of notes) {
    const title = noteTitle(note.path).toLowerCase();
    if (!index.has(title)) index.set(title, note.path);
  }
  return index;
}

function clean(value: string): string {
  return value.replace(/^["']|["']$/g, "").trim();
}

/** A short stable id (FNV-1a): the same item gets the same id on every computer. */
export function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

// ---- Editing the hobbies note ------------------------------------------------------------

/** Sets one field of a hobby (an empty value removes the line). */
export function setHobbyField(
  content: string,
  name: string,
  key: HobbyField,
  value: string,
): string {
  const section = sections(content).find((s) => s.name === name);
  if (!section) return content;
  const lines = content.split("\n");
  const body = lines.slice(section.line + 1, section.end);
  const at = body.findIndex((text) => FIELD.exec(text)?.[1].toLowerCase() === key);
  const line = `- ${key}: ${value.trim()}`;
  if (at >= 0) {
    if (value.trim()) body[at] = line;
    else body.splice(at, 1);
  } else if (value.trim()) {
    const lastField = body.findLastIndex((text) => FIELD.test(text));
    const insertAt = lastField >= 0 ? lastField + 1 : trimEnd(body);
    body.splice(insertAt, 0, ...(lastField >= 0 || insertAt === 0 ? [line] : ["", line]));
  }
  lines.splice(section.line + 1, section.end - section.line - 1, ...body);
  return lines.join("\n");
}

/** Replaces a hobby's description, keeping its fields. */
export function setHobbyDescription(content: string, name: string, text: string): string {
  const section = sections(content).find((s) => s.name === name);
  if (!section) return content;
  const lines = content.split("\n");
  const body = lines.slice(section.line + 1, section.end);
  const fields = body.filter(
    (t) => FIELD.test(t) && HOBBY_FIELDS.includes(FIELD.exec(t)![1].toLowerCase() as HobbyField),
  );
  const next = [...(text.trim() ? [text.trim(), ""] : []), ...fields, ""];
  lines.splice(section.line + 1, section.end - section.line - 1, ...next);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n");
}

/** Adds a hobby at the end of the note, with a starting amount of time. */
export function addHobby(content: string, name: string): string {
  const base = content.replace(/\s*$/, "");
  const block = `## ${name.trim()}\n\n- weekly: 2h\n- session: 30m-1h\n- priority: normal\n- skippable: yes\n`;
  return `${base}${base ? "\n\n" : ""}${block}`;
}

/** Removes a hobby and everything under its heading. */
export function removeHobby(content: string, name: string): string {
  const section = sections(content).find((s) => s.name === name);
  if (!section) return content;
  const lines = content.split("\n");
  lines.splice(section.line, section.end - section.line);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n");
}

export function hobbiesTemplate(): string {
  return "---\ntype: hobbies\n---\n# Hobbies\n\nOne heading per hobby. The planner finds time for each one every week.\n";
}

function trimEnd(lines: string[]): number {
  let end = lines.length;
  while (end > 0 && !lines[end - 1].trim()) end--;
  return end;
}
