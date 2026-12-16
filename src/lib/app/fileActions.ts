import { invoke } from "@tauri-apps/api/core";
import { notify } from "../cmdline/notify.svelte";
import { cmdline } from "../cmdline/cmdline.svelte";
import { saveAll } from "../editor/editors";
import { baseName, joinPath, noteTitle, parentOf } from "../fs/path";
import { isTauri } from "../fs/tauriStore";
import { noteIcons } from "../sidebar/icons.svelte";
import { tree } from "../sidebar/tree.svelte";
import { dialog } from "../ui/dialog.svelte";
import { makeLink } from "../vault/links";
import { workspace } from "../workspace/workspace.svelte";
import { noteIndex } from "./noteIndex.svelte";
import { app } from "./state.svelte";

/**
 * What you can do to a note or folder: the sidebar, tabs, the graph and ":" commands all
 * call these, so a rename or delete behaves the same everywhere.
 */

const vault = () => app.vault!;

/** "Ideas.md" → "Ideas"; folders keep their name. */
function shownName(path: string, isDir: boolean): string {
  return isDir ? baseName(path) : baseName(path).replace(/\.md$/i, "");
}

/** Names must stay inside their folder and be valid on Windows too. */
export function badName(name: string): string | null {
  if (!name.trim()) return "Give it a name";
  if (/[\\/:*?"<>|]/.test(name)) return 'Names cannot contain \\ / : * ? " < > |';
  if (name.startsWith(".")) return "Names starting with a dot are hidden";
  return null;
}

async function afterChange() {
  await noteIndex.reload();
  app.changed();
}

/** Moves or renames, then keeps tabs, icons and links pointing at the new place. */
export async function moveEntry(from: string, to: string): Promise<boolean> {
  if (from === to) return true;
  await saveAll();
  try {
    await vault().rename(from, to);
  } catch (error) {
    notify.show(`Could not move: ${String(error)}`, "error");
    return false;
  }
  workspace.rename(from, to);
  tree.rename(from, to);
  await noteIcons.move(from, to);
  await afterChange();
  return true;
}

export async function renameEntry(path: string, isDir: boolean) {
  const current = shownName(path, isDir);
  const name = await dialog.prompt({
    title: isDir ? "Rename folder" : "Rename note",
    body: isDir ? undefined : "Links to it are updated too.",
    confirm: "Rename",
    value: current,
  });
  if (name === null || name === current) return;
  const problem = badName(name);
  if (problem) return notify.show(problem, "warn");
  const ext = isDir ? "" : (/\.[^./]+$/.exec(baseName(path))?.[0] ?? "");
  await moveEntry(path, joinPath(parentOf(path), name + ext));
}

/** Moves a note or folder into another folder ("" is the vault's top level). */
export async function moveInto(path: string, folder: string) {
  if (folder === path || folder.startsWith(path + "/") || parentOf(path) === folder) return;
  await moveEntry(path, joinPath(folder, baseName(path)));
}

export async function deleteEntry(path: string, isDir: boolean) {
  const name = shownName(path, isDir);
  const sure = await dialog.confirm({
    title: `Delete "${name}"?`,
    body: isDir
      ? "The folder and everything in it go to the vault's trash."
      : "It goes to the vault's trash, so you can bring it back.",
    confirm: "Delete",
    danger: true,
  });
  if (sure) await trashEntry(path, name);
}

/** Moves to .trash without asking, with an Undo button. */
export async function trashEntry(path: string, name = shownName(path, !path.endsWith(".md"))) {
  await saveAll();
  workspace.forget(path);
  let where: string;
  try {
    where = await vault().trash(path);
  } catch (error) {
    return notify.show(`Could not delete: ${String(error)}`, "error");
  }
  await noteIcons.forget(path);
  await afterChange();
  notify.show(`Deleted "${name}"`, "info", 6000, {
    label: "Undo",
    run: async () => {
      await vault().restore(where, path);
      await afterChange();
    },
  });
}

/** Opens the cmdline ready to name a new note in this folder. */
export function newNoteIn(folder: string) {
  tree.expand(folder);
  cmdline.openEx(`enew ${folder ? folder + "/" : ""}`);
}

export async function newFolderIn(parent: string) {
  const name = await dialog.prompt({ title: "New folder", confirm: "Create", value: "" });
  if (name === null) return;
  const problem = badName(name);
  if (problem) return notify.show(problem, "warn");
  const path = joinPath(parent, name);
  if (await app.fileStore?.exists(path)) return notify.show(`"${name}" already exists`, "warn");
  await vault().createFolder(path);
  tree.expand(parent);
  await afterChange();
}

/** Copies a note next to itself as "Name copy". */
export async function duplicateNote(path: string) {
  const folder = parentOf(path);
  let copy = joinPath(folder, `${noteTitle(path)} copy.md`);
  for (let n = 2; await app.fileStore?.exists(copy); n++) {
    copy = joinPath(folder, `${noteTitle(path)} copy ${n}.md`);
  }
  await vault().save(copy, await vault().read(path));
  await afterChange();
  app.open(copy);
}

/** The [[link]] to a note: its title, or its path when another note has the same title. */
export function linkTo(path: string): string {
  const title = noteTitle(path);
  return makeLink(noteIndex.resolve(title) === path ? title : path.replace(/\.md$/i, ""));
}

export async function copyText(text: string, what: string) {
  await navigator.clipboard.writeText(text);
  notify.show(`Copied ${what}`);
}

/** Shows the note or folder in the system file manager (desktop app only). */
export async function reveal(path: string) {
  if (!isTauri()) return notify.show("Only in the desktop app", "warn");
  try {
    await invoke("vault_reveal", { path });
  } catch (error) {
    notify.show(String(error), "error");
  }
}
