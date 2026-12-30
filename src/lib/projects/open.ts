import { moveEntry } from "../app/fileActions";
import { noteIndex } from "../app/noteIndex.svelte";
import { app } from "../app/state.svelte";
import { joinPath, noteTitle, parentOf } from "../fs/path";
import { notify } from "../ui/notify.svelte";
import { workspace } from "../workspace/workspace.svelte";
import { changeNote } from "../planner/taskMenu";
import { addProjectTask, takenIds, type Project } from "./projects";
import { boardFile, boardOf, projectFolder } from "./folder";

/** Shows a project's tasks in columns: its board note, or the board of a single-note project. */
export function openBoard(path: string) {
  const board = boardOf(path, noteIndex.notes);
  if (board) app.open(board);
  else workspace.go({ kind: "project", path });
}

/** Writes a new task on the project's board, or in its note, with the next free id. */
export async function addTask(project: Project, text: string) {
  const { key, path } = project;
  const taken = key ? takenIds(key, noteIndex.notes) : [];
  const home = boardOf(path, noteIndex.notes) ?? path;
  await changeNote(home, (content) => addProjectTask(content, text, key, taken));
}

/** Gives a single-note project a folder of its own, with a board. Its tasks stay in its note. */
export async function makeFolder(path: string) {
  const title = noteTitle(path);
  const folder = projectFolder(path, noteIndex.notes) ?? joinPath(parentOf(path), title);
  const target = joinPath(folder, `${title}.md`);
  if (target !== path && (await app.fileStore?.exists(folder)))
    return notify.show(`There is already a folder called ${title}`, "warn");
  if (!(await moveEntry(path, target))) return;
  const board = boardFile(folder, title);
  await app.vault!.save(board.path, board.content);
  await noteIndex.reload();
  app.changed();
}
