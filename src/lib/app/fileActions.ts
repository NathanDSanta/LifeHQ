import { invoke } from "@tauri-apps/api/core";
import { notify } from "../ui/notify.svelte";
import { saveAll } from "../editor/editors";
import { baseName, joinPath, noteTitle, parentOf } from "../fs/path";
import { isTauri } from "../fs/tauriStore";
import { noteIcons } from "../sidebar/icons.svelte";
import { selection } from "../sidebar/selection.svelte";
import { tree } from "../sidebar/tree.svelte";
import { dialog } from "../ui/dialog.svelte";
import { dayNames } from "../vault/dayNames.svelte";
import { makeLink } from "../vault/links";
import { workspace } from "../workspace/workspace.svelte";
import { noteIndex } from "./noteIndex.svelte";
import { app } from "./state.svelte";

/**
 * What you can do to a note or folder: the sidebar, tabs, the graph and shortcuts all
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

/** Gives every day's note the name the current format gives it. */
export async function renameDays() {
  await saveAll();
  const wanted = dayNames.others;
  let done: typeof wanted = [];
  try {
    done = await vault().renameMany(wanted);
  } catch (error) {
    notify.show(`Could not rename them all: ${String(error)}`, "error");
    // Those that did move must still take their tabs and icons along.
    const files = new Set(await vault().allFiles());
    done = wanted.filter(({ from, to }) => files.has(to) && !files.has(from));
  }
  for (const { from, to } of done) {
    workspace.rename(from, to);
    await noteIcons.move(from, to);
  }
  await afterChange();
  if (done.length) notify.show(`Renamed ${done.length} ${done.length === 1 ? "day" : "days"}`);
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

/** Moves several at once, one after the other. */
export async function moveAll(paths: string[], folder: string) {
  selection.clear();
  for (const path of paths) await moveInto(path, folder);
}

/** Asks, then moves notes and folders to the trash together. */
export async function deleteEntries(paths: string[]) {
  const isDir = (path: string) => !path.endsWith(".md");
  const [only] = paths;
  const folders = paths.filter(isDir).length;
  const sure = await dialog.confirm({
    title:
      paths.length === 1
        ? `Delete "${shownName(only, isDir(only))}"?`
        : `Delete ${paths.length} things?`,
    body: [
      paths.length > 1 &&
        paths
          .slice(0, 6)
          .map((p) => shownName(p, isDir(p)))
          .join("\n") + (paths.length > 6 ? `\nand ${paths.length - 6} more` : ""),
      folders
        ? "Folders go with everything in them. It all goes to the vault's trash."
        : `${paths.length === 1 ? "It goes" : "They go"} to the vault's trash, so you can bring ${
            paths.length === 1 ? "it" : "them"
          } back.`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    confirm: "Delete",
    danger: true,
  });
  if (sure) await trashEntries(paths);
}

async function trashEntries(paths: string[]) {
  await saveAll();
  selection.clear();
  const gone: { path: string; where: string }[] = [];
  for (const path of paths) {
    workspace.forget(path);
    try {
      gone.push({ path, where: await vault().trash(path) });
      await noteIcons.forget(path);
    } catch (error) {
      notify.show(`Could not delete ${baseName(path)}: ${String(error)}`, "error");
    }
  }
  await afterChange();
  if (!gone.length) return;
  const name = baseName(gone[0].path).replace(/\.md$/i, "");
  notify.show(
    gone.length === 1 ? `Deleted "${name}"` : `Deleted ${gone.length} things`,
    "info",
    6000,
    {
      label: "Undo",
      run: async () => {
        for (const { path, where } of gone) await vault().restore(where, path);
        await afterChange();
      },
    },
  );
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
