import { isTauri } from "../fs/tauriStore";
import { noteIcons } from "../sidebar/icons.svelte";
import { tree } from "../sidebar/tree.svelte";
import { dialog } from "../ui/dialog.svelte";
import type { MenuEntry } from "../ui/menu.svelte";
import type { Tab } from "../workspace/panes";
import { workspace } from "../workspace/workspace.svelte";
import {
  copyText,
  deleteEntry,
  duplicateNote,
  linkTo,
  newFolderIn,
  newNoteIn,
  renameEntry,
  reveal,
} from "./fileActions";
import { app } from "./state.svelte";

/**
 * Right-click menus, one per kind of thing. Each only lists what acts on the thing
 * under the pointer: no Back, no Go to.
 */

const desktop = () => isTauri();
const noteTab = (path: string): Tab => ({ kind: "note", path });

/** Where the icon picker opens: near the pointer, kept on screen. */
function pickIconAt(event: MouseEvent, path: string, fallback: string) {
  const x = Math.min(event.clientX, window.innerWidth - 300);
  const y = Math.min(event.clientY, window.innerHeight - 340);
  return () => (noteIcons.picking = { path, x, y, fallback });
}

/** Opening and splitting: the same for a note wherever it shows up. */
export function openEntries(path: string): MenuEntry[] {
  return [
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
    { label: "Delete", icon: "trash-2", danger: true, run: () => deleteEntry(path, false) },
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
    { label: "New note here", icon: "file-plus", run: () => newNoteIn(path) },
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
    { label: "Delete folder", icon: "trash-2", danger: true, run: () => deleteEntry(path, true) },
  ];
}

/** Right-click on the empty part of the sidebar, or on the vault's name. */
export function vaultMenu(): MenuEntry[] {
  return [
    { label: "New note", icon: "file-plus", run: () => newNoteIn("") },
    { label: "New folder", icon: "folder-plus", run: () => newFolderIn("") },
    "-",
    { label: "Collapse all folders", icon: "list", run: () => tree.collapseAll() },
    { label: "Rename vault…", icon: "pencil", run: renameVault },
    ...(desktop()
      ? [{ label: "Show in file manager", icon: "folder-search", run: () => reveal("") }]
      : []),
  ];
}

export async function renameVault() {
  const name = await dialog.prompt({ title: "Vault name", confirm: "Save", value: app.vaultName });
  if (name !== null) await app.updateSettings({ vaultName: name });
}

/** Right-click on a tab in the top bar. */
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
