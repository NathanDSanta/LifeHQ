import { noteTitle } from "../fs/path";
import { inProject, projectFolder } from "./folder";
import { parseNote } from "../vault/frontmatter";
import { findTasks } from "../vault/tasks";
import { taskMeta, taskTitle } from "../planner/items";

/**
 * Projects are notes with `type: project`. With a `key` (LIF) their tasks get ids
 * (LIF-1, LIF-2…) that commits, branches and pull requests can name; with a `repo`
 * (owner/name) LifeHQ follows that GitHub repository and moves the tasks it names.
 */
export interface Project {
  path: string;
  name: string;
  key: string | null;
  repo: string | null;
  status: string;
}

export interface ProjectTask {
  project: Project;
  path: string;
  line: number;
  /** The task's words, without its id or planner signs. */
  title: string;
  id: string | null;
  mark: string;
  due?: string;
  priority: number;
  /** Pull requests the task itself names: "#42" or a pull request link. */
  pulls: number[];
}

interface NoteText {
  path: string;
  content: string;
}

const KEY = /^[A-Z][A-Z0-9]{1,9}$/;

export function readProjects(notes: NoteText[]): Project[] {
  return notes.flatMap((note) => {
    const { fields } = parseNote(note.content);
    if (clean(fields.type ?? "").toLowerCase() !== "project") return [];
    const key = clean(fields.key ?? "").toUpperCase();
    const repo = clean(fields.repo ?? "")
      .replace(/^https:\/\/github\.com\//, "")
      .replace(/\.git$/, "");
    return [
      {
        path: note.path,
        name: clean(fields.name ?? "") || noteTitle(note.path),
        key: KEY.test(key) ? key : null,
        repo: /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : null,
        status: clean(fields.status ?? "active").toLowerCase(),
      },
    ];
  });
}

/** "LIF-7" style ids named in some text (a commit message, a branch, a pull request). */
export function mentions(text: string, keys: string[]): string[] {
  if (!keys.length) return [];
  const pattern = new RegExp(`(?<![\\w-])(${keys.map(escape).join("|")})-(\\d+)(?!\\w)`, "gi");
  const found = new Set<string>();
  for (const match of text.matchAll(pattern))
    found.add(`${match[1].toUpperCase()}-${Number(match[2])}`);
  return [...found];
}

/** The project's tasks: in its notes, or anywhere if they link to it or carry its key. */
export function projectTasks(project: Project, notes: NoteText[]): ProjectTask[] {
  const title = noteTitle(project.path).toLowerCase();
  const folder = projectFolder(project.path, notes);
  const tasks: ProjectTask[] = [];
  for (const note of notes) {
    const lines = note.content.split("\n");
    for (const task of findTasks(note)) {
      const raw = lines[task.line];
      const id = project.key ? (mentions(raw, [project.key])[0] ?? null) : null;
      const links = [...task.text.matchAll(/\[\[([^\]|#]+)/g)].map((m) =>
        m[1].trim().toLowerCase(),
      );
      if (!inProject(note.path, project.path, folder) && !id && !links.includes(title)) continue;
      tasks.push({
        project,
        path: note.path,
        line: task.line,
        title: clean(
          taskTitle(task.text)
            .replace(idPattern(project.key), "")
            .replace(PULL, "")
            .replace(/\(\s*\)/g, ""),
        ),
        id,
        mark: task.mark,
        due: task.due,
        priority: taskMeta(raw).priority,
        pulls: [...raw.matchAll(PULL)].map((m) => Number(m[1] ?? m[2])),
      });
    }
  }
  return tasks;
}

/** "#42", "PR #42" or "https://github.com/o/r/pull/42" in a task. */
const PULL =
  /(?:^|(?<=[\s(]))(?:PR\s*)?#(\d+)\b|https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/(\d+)/gi;

function idPattern(key: string | null): RegExp {
  return key ? new RegExp(`\\s*\\b${escape(key)}-\\d+\\b`, "gi") : /$^/;
}

/**
 * Gives every task in a project's note that has no id the next free one ("LIF-8"), at the
 * end of the line. Returns the note unchanged when there's nothing to number.
 */
export function numberTasks(content: string, key: string, taken: number[] = []): string {
  const lines = content.split("\n");
  const used = new Set(taken);
  for (const raw of lines)
    for (const id of mentions(raw, [key])) used.add(Number(id.split("-")[1]));
  let next = Math.max(0, ...used) + 1;
  let changed = false;
  for (const task of findTasks({ path: "", content })) {
    if (mentions(lines[task.line], [key]).length) continue;
    lines[task.line] = `${lines[task.line].replace(/\s+$/, "")} ${key}-${next++}`;
    changed = true;
  }
  return changed ? lines.join("\n") : content;
}

/** A new task at the end of a project's note, with the next id its other notes don't have. */
export function addProjectTask(
  content: string,
  text: string,
  key: string | null,
  taken: number[] = [],
): string {
  const base = content.replace(/\s*$/, "\n");
  const task = `${base}- [ ] ${text.trim()}\n`;
  return key ? numberTasks(task, key, taken) : task;
}

/** The ids' numbers already used for a key, anywhere in some notes. */
export function takenIds(key: string, notes: NoteText[]): number[] {
  return notes.flatMap((n) => mentions(n.content, [key]).map((id) => Number(id.split("-")[1])));
}

function clean(value: string): string {
  return value
    .replace(/^["']|["']$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
