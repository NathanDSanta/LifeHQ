import { isTauri } from "../fs/tauriStore";
import { noteIcons } from "../sidebar/icons.svelte";
import { tree } from "../sidebar/tree.svelte";
import { dialog } from "../ui/dialog.svelte";
import type { MenuEntry } from "../ui/menu.svelte";
import type { Tab } from "../workspace/panes";
import { workspace } from "../workspace/workspace.svelte";
import {
  copyText,
  deleteEntries,
  duplicateNote,
  linkTo,
  newFolderIn,
  renameEntry,
  reveal,
} from "./fileActions";
import { newContact, newNote, newPlaceNote, newProject } from "./create";
import { app } from "./state.svelte";

/**
 * Right-click menus, one per kind of thing. Each only lists what acts on the thing
 * under the pointer: no Back, no Go to.
 */

const desktop = () => isTauri();
const noteTab = (path: string): Tab => ({ kind: "note", path });

/** Where the icon picker opens: by the pointer. */
export function pickIconAt(event: MouseEvent, path: string, fallback: string) {
  const { clientX: x, clientY: y } = event;
  return () => (noteIcons.picking = { path, x, y, fallback });
}

/** Opening and splitting: the same for a note wherever it shows up. */
export function openEntries(path: string): MenuEntry[] {
  return [
    { label: "Open in a new tab", icon: "plus", run: () => workspace.open(noteTab(path)) },
    {
      label: "Open to the right",
      icon: "panel-right",
      run: () => workspace.openSplit(noteTab(path)),
    },
    {
      label: "Open below",
      icon: "panel-bottom",
      run: () => workspace.openSplit(noteTab(path), "horizontal"),
    },
  ];
}

/** Copying, revealing, renaming and deleting a note. */
export function noteEntries(path: string): MenuEntry[] {
  return [
    { label: "Copy link", icon: "link", run: () => copyText(linkTo(path), "the link") },
    { label: "Copy path", icon: "copy", run: () => copyText(path, "the path") },
    { label: "Duplicate", icon: "copy-plus", run: () => duplicateNote(path) },
    ...(desktop()
      ? [{ label: "Show in file manager", icon: "folder-search", run: () => reveal(path) }]
      : []),
    "-",
    { label: "Rename…", icon: "pencil", run: () => renameEntry(path, false) },
    {
      label: "Delete",
      icon: "trash-2",
      hint: "Del",
      danger: true,
      run: () => deleteEntries([path]),
    },
  ];
}

export function noteMenu(event: MouseEvent, path: string, fallbackIcon: string): MenuEntry[] {
  return [
    ...openEntries(path),
    { label: "Change icon…", icon: "shapes", run: pickIconAt(event, path, fallbackIcon) },
    "-",
    ...noteEntries(path),
  ];
}

export function folderMenu(
  event: MouseEvent,
  path: string,
  options: { fallbackIcon: string; indexed: boolean; toggleIndex: () => unknown },
): MenuEntry[] {
  return [
    { label: "New note here", icon: "file-plus", run: () => newNote(path) },
    { label: "New folder here", icon: "folder-plus", run: () => newFolderIn(path) },
    "-",
    {
      label: options.indexed ? "Remove the Index note" : "Add an Index note",
      icon: "list",
      run: options.toggleIndex,
    },
    { label: "Change icon…", icon: "shapes", run: pickIconAt(event, path, options.fallbackIcon) },
    { label: "Copy path", icon: "copy", run: () => copyText(path, "the path") },
    ...(desktop()
      ? [{ label: "Show in file manager", icon: "folder-search", run: () => reveal(path) }]
      : []),
    "-",
    { label: "Rename…", icon: "pencil", run: () => renameEntry(path, true) },
    { label: "Delete folder", icon: "trash-2", danger: true, run: () => deleteEntries([path]) },
  ];
}

/** Right-click on one of several rows picked in the sidebar. */
export function pickedMenu(paths: string[]): MenuEntry[] {
  const notes = paths.filter((p) => p.endsWith(".md"));
  return [
    ...(notes.length
      ? [
          {
            label: notes.length === 1 ? "Open in a new tab" : `Open ${notes.length} in new tabs`,
            icon: "plus",
            run: () => notes.forEach((path) => workspace.open(noteTab(path))),
          },
        ]
      : []),
    "-",
    {
      label: `Delete ${paths.length}…`,
      icon: "trash-2",
      hint: "Del",
      danger: true,
      run: () => deleteEntries(paths),
    },
  ];
}

/** Right-click on the empty part of the sidebar, or on its heading. */
export function vaultMenu(): MenuEntry[] {
  return [
    { label: "New note", icon: "file-plus", run: () => newNote("") },
    { label: "New person", icon: "user-round", run: () => newContact() },
    { label: "New place", icon: "map-pin", run: () => newPlaceNote() },
    { label: "New project", icon: "folder-kanban", run: () => newProject() },
    { label: "New folder", icon: "folder-plus", run: () => newFolderIn("") },
    "-",
    { label: "Collapse all folders", icon: "list", run: () => tree.collapseAll() },
    { label: "Rename this list…", icon: "pencil", run: renameVault },
    ...(desktop()
      ? [{ label: "Show in file manager", icon: "folder-search", run: () => reveal("") }]
      : []),
  ];
}

export async function renameVault() {
  const name = await dialog.prompt({
    title: "What to call your notes",
    confirm: "Save",
    value: app.vaultName,
  });
  if (name !== null) await app.updateSettings({ vaultName: name });
}

/** Right-click on a tab. */
export function tabMenu(col: number, row: number, index: number, tab: Tab): MenuEntry[] {
  const note = tab.kind === "note" && tab.path ? tab.path : null;
  return [
    { label: "Close", icon: "x", run: () => workspace.closeTabAt(col, row, index) },
    { label: "Close others", run: () => workspace.closeOthers(col, row, index) },
    { label: "Close tabs to the right", run: () => workspace.closeRight(col, row, index) },
    "-",
    { label: "Open to the right", icon: "panel-right", run: () => workspace.openSplit(tab) },
    {
      label: "Open below",
      icon: "panel-bottom",
      run: () => workspace.openSplit(tab, "horizontal"),
    },
    ...(note ? ["-" as const, ...noteEntries(note)] : []),
  ];
}
