import { baseName, joinPath, noteTitle, parentOf } from "../fs/path";
import { parseNote } from "../vault/frontmatter";

/**
 * A project is a folder: its own note (the overview), its board (a note with
 * `type: board`, tasks in columns), and any other notes. A project that is a single note
 * works too.
 */
interface NoteText {
  path: string;
  content: string;
}

function isBoard(note: NoteText): boolean {
  const type = parseNote(note.content).fields.type ?? "";
  return type.replace(/["']/g, "").trim().toLowerCase() === "board";
}

/** The folder of a project's note: named like it, or with a board beside it. */
export function projectFolder(path: string, notes: NoteText[]): string | null {
  const folder = parentOf(path);
  if (!folder) return null;
  if (baseName(folder).toLowerCase() === noteTitle(path).toLowerCase()) return folder;
  return boardIn(folder, notes) ? folder : null;
}

function boardIn(folder: string, notes: NoteText[]): string | null {
  return notes.find((n) => parentOf(n.path) === folder && isBoard(n))?.path ?? null;
}

/** The project's board note, where its new tasks go. */
export function boardOf(path: string, notes: NoteText[]): string | null {
  const folder = projectFolder(path, notes);
  return folder && boardIn(folder, notes);
}

/** Whether a note is the project's: its own, or one in its folder. */
export function inProject(note: string, path: string, folder: string | null): boolean {
  return note === path || (!!folder && note.startsWith(`${folder}/`));
}

/** The files a new project starts with. */
export function newProjectFiles(name: string, file: string): { path: string; content: string }[] {
  const key = name
    .replace(/[^a-z0-9]/gi, "")
    .replace(/^\d+/, "")
    .slice(0, 3)
    .toUpperCase();
  const fields = ["type: project", ...(key.length > 1 ? [`key: ${key}`] : [])];
  const folder = joinPath("Projects", file);
  return [
    { path: joinPath(folder, `${file}.md`), content: `---\n${fields.join("\n")}\n---\n` },
    boardFile(folder, file),
  ];
}

export function boardFile(folder: string, title: string): { path: string; content: string } {
  return { path: joinPath(folder, `${title} board.md`), content: "---\ntype: board\n---\n" };
}
