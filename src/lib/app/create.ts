import { noteTitle, parentOf, joinPath } from "../fs/path";
import { contactTemplate } from "../notes/contact";
import { newPlace, placeFileName } from "../places/places";
import { newProjectFiles } from "../projects/folder";
import { DIARY_FOLDER, dayNames } from "../vault/dayNames.svelte";
import { dialog } from "../ui/dialog.svelte";
import { notify } from "../ui/notify.svelte";
import { tree } from "../sidebar/tree.svelte";
import { workspace } from "../workspace/workspace.svelte";
import { badName } from "./fileActions";
import { noteIndex } from "./noteIndex.svelte";
import { app } from "./state.svelte";
import { ui } from "./ui.svelte";

/** Making new things: notes, people, places and projects. */

/** Writes a note if there is none there yet, then opens it. */
async function openAt(path: string, content: string) {
  if (!app.vault) return;
  if (!(await app.fileStore?.exists(path))) {
    await app.vault.save(path, content);
    await noteIndex.reload();
    app.changed();
  }
  app.open(path);
}

/** An empty note, opened with its title ready to type. */
export async function newNote(folder = "") {
  let path = joinPath(folder, "Untitled.md");
  for (let n = 2; await app.fileStore?.exists(path); n++)
    path = joinPath(folder, `Untitled ${n}.md`);
  tree.expand(folder);
  ui.naming = path;
  await openAt(path, "");
}

/** Opens the note a name points to, making it next to the open note when there is none. */
export async function openOrCreate(name: string) {
  const clean = name.trim().replace(/\.md$/i, "");
  const found = noteIndex.resolve(clean);
  if (found) return app.open(found);
  const day = !clean.includes("/") && dayNames.read(joinPath(DIARY_FOLDER, `${clean}.md`));
  if (day) return app.openDay(new Date(`${day}T12:00`));
  const problem = badName(noteTitle(clean));
  if (problem) return notify.show(problem, "warn");
  const here = workspace.active?.kind === "note" ? parentOf(workspace.activePath ?? "") : "";
  const path = clean.includes("/") ? joinPath(`${clean}.md`) : joinPath(here, `${clean}.md`);
  await openAt(path, "");
}

async function ask(title: string, placeholder: string): Promise<string | null> {
  const name = await dialog.prompt({ title, placeholder, confirm: "Create" });
  if (!name?.trim()) return null;
  return name.trim();
}

export async function newContact(name?: string | null) {
  name ??= await ask("New person", "Their name");
  if (name) await openAt(joinPath("People", `${placeFileName(name)}.md`), contactTemplate(name));
}

export async function newPlaceNote(name?: string | null) {
  name ??= await ask("New place", "Its name");
  if (!name) return;
  const { path, content } = newPlace({ name });
  await openAt(path, content);
}

export async function newProject(name?: string | null) {
  name ??= await ask("New project", "Its name");
  if (!name) return;
  const [main, board] = newProjectFiles(name, placeFileName(name));
  if (app.vault && !(await app.fileStore?.exists(main.path)))
    await app.vault.save(board.path, board.content);
  tree.expand(parentOf(main.path));
  await openAt(main.path, main.content);
  return main.path;
}
