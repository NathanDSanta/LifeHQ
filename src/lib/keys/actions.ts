import type { EditorView } from "@codemirror/view";
import { app } from "../app/state.svelte";
import { ui } from "../app/ui.svelte";
import { noteIndex } from "../app/noteIndex.svelte";
import { cmdline } from "../cmdline/cmdline.svelte";
import { notify } from "../cmdline/notify.svelte";
import { activeEditor, saveEditor } from "../editor/editors";
import { flash, type FlashMode } from "../editor/flash.svelte";
import { toggleCheckbox } from "../editor/livePreview";
import { insertStamp } from "../vault/daily";
import { diaryDay } from "../vault/tasks";
import { addDays } from "../dashboard/calendar";
import { music } from "../music/player.svelte";
import { openHubWindow } from "../hub/window/host.svelte";
import { board } from "../projects/openBoard";
import { workspace } from "../workspace/workspace.svelte";
import { graphState } from "../graph/graphStore.svelte";

/** Opens the hub in its own window; in a browser, where there are no windows, it fills the page. */
async function openHub() {
  if (!(await openHubWindow())) await app.updateSettings({ mode: "hub" });
}

/** Opens the graph page: of the whole vault, or around one note. */
function openGraph(focus: string | null) {
  graphState.focus = focus;
  app.go("graph");
}

/** Something you can bind to a key, a leader map or a Ctrl shortcut. */
export interface Action {
  id: string;
  desc: string;
  run: () => unknown;
}

const editor = (): EditorView | null => activeEditor(workspace.activePath);

/** Runs fn with the focused note's editor, or says there is none. */
function withEditor(fn: (view: EditorView) => unknown) {
  return () => {
    const view = editor();
    if (view) return fn(view);
    notify.show("Open a note first", "warn");
  };
}

function startFlash(mode: FlashMode) {
  return withEditor((view) => flash.start(view, mode));
}

/** Moves to the diary note one day before or after the open one (or today). */
function shiftDay(step: number) {
  return () => {
    const iso = workspace.activePath ? diaryDay(workspace.activePath) : null;
    const base = iso ? new Date(`${iso}T12:00:00`) : new Date();
    return app.openDay(addDays(base, step));
  };
}

async function newNote() {
  cmdline.openEx("enew ");
}

function selectionText(view: EditorView): string {
  const { from, to } = view.state.selection.main;
  if (from !== to) return view.state.sliceDoc(from, to);
  return view.state.doc.lineAt(from).text + "\n";
}

async function copy(text: string) {
  await navigator.clipboard.writeText(text);
  notify.show(`Copied ${text.split("\n").filter(Boolean).length || 1} line(s)`);
}

/** "_dP: paste over the selection without losing what you copied. */
async function pasteOver(view: EditorView) {
  const text = await navigator.clipboard.readText();
  const { from, to } = view.state.selection.main;
  view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length } });
}

function stamp(view: EditorView) {
  const head = view.state.selection.main.head;
  const doc = view.state.doc.toString();
  const result = insertStamp(doc, head, new Date());
  view.dispatch({
    changes: { from: 0, to: doc.length, insert: result.text },
    selection: { anchor: result.cursor },
  });
  view.focus();
}

export const ACTIONS: Action[] = [
  { id: "cmdline.open", desc: "Command line", run: () => cmdline.openEx() },
  { id: "search.notes", desc: "Find a note", run: () => cmdline.openSearch() },
  { id: "help.keys", desc: "All keymaps", run: () => (ui.helpOpen = !ui.helpOpen) },
  { id: "notify.dismiss", desc: "Dismiss messages", run: () => notify.dismiss() },
  { id: "file.save", desc: "Save file", run: withEditor(async (v) => save(v)) },
  { id: "file.saveAs", desc: "Save as…", run: () => cmdline.openEx("saveas ") },
  { id: "note.new", desc: "New note", run: newNote },
  { id: "tab.close", desc: "Close tab", run: () => workspace.close() },
  { id: "tab.next", desc: "Next tab", run: () => workspace.cycle(1) },
  { id: "tab.prev", desc: "Previous tab", run: () => workspace.cycle(-1) },
  { id: "pane.vsplit", desc: "Vertical split", run: () => workspace.split("vertical") },
  { id: "pane.hsplit", desc: "Horizontal split", run: () => workspace.split("horizontal") },
  { id: "pane.left", desc: "Focus left window", run: () => workspace.move("left") },
  { id: "pane.right", desc: "Focus right window", run: () => workspace.move("right") },
  { id: "pane.up", desc: "Focus upper window", run: () => workspace.move("up") },
  { id: "pane.down", desc: "Focus lower window", run: () => workspace.move("down") },
  { id: "pane.close", desc: "Close window", run: () => workspace.closePane() },
  { id: "sidebar.toggle", desc: "Toggle sidebar", run: toggleSidebar },
  {
    id: "sidebar.files",
    desc: "Vault files",
    run: () => app.updateSettings({ sidebarOpen: true }),
  },
  { id: "diary.today", desc: "Today's diary", run: () => app.openDay(new Date()) },
  { id: "diary.next", desc: "Next day", run: shiftDay(1) },
  { id: "diary.prev", desc: "Previous day", run: shiftDay(-1) },
  { id: "diary.stamp", desc: "Stamp the time", run: withEditor(stamp) },
  { id: "view.dashboard", desc: "Dashboard", run: () => app.go("dashboard") },
  { id: "view.tasks", desc: "Tasks", run: () => app.go("tasks") },
  { id: "view.music", desc: "Music page", run: () => app.go("music") },
  { id: "view.settings", desc: "Settings", run: () => app.go("settings") },
  { id: "view.hub", desc: "3D hub", run: openHub },
  { id: "view.graph", desc: "Graph of all notes", run: () => openGraph(null) },
  { id: "view.map", desc: "Map of your places", run: () => app.go("map") },
  { id: "view.planner", desc: "Timetable", run: () => app.go("planner") },
  { id: "view.hobbies", desc: "Hobbies", run: () => app.go("hobbies") },
  {
    id: "view.board",
    desc: "Project board",
    run: () => board(),
  },
  { id: "graph.local", desc: "Graph around this note", run: () => openGraph(workspace.activePath) },
  { id: "profile.open", desc: "Profile", run: () => (ui.profileOpen = !ui.profileOpen) },
  { id: "flash.jump", desc: "Flash jump", run: startFlash("jump") },
  { id: "flash.blocks", desc: "Flash to a block", run: startFlash("blocks") },
  { id: "flash.search", desc: "Search in note", run: startFlash("search") },
  { id: "clip.copy", desc: "Copy to clipboard", run: withEditor((v) => copy(selectionText(v))) },
  {
    id: "clip.copyLine",
    desc: "Copy line to clipboard",
    run: withEditor((v) => copy(v.state.doc.lineAt(v.state.selection.main.head).text + "\n")),
  },
  { id: "clip.paste", desc: "Paste, keep clipboard", run: withEditor(pasteOver) },
  {
    id: "task.toggle",
    desc: "Tick task on this line",
    run: withEditor((v) => toggleCheckbox(v, v.state.selection.main.head)),
  },
  { id: "music.toggle", desc: "Play / pause", run: () => music.toggle() },
  { id: "music.next", desc: "Next track", run: () => music.next() },
  { id: "music.prev", desc: "Previous track", run: () => music.previous() },
  { id: "vim.toggle", desc: "Vim mode on/off", run: toggleVim },
  { id: "editor.numbers", desc: "Line numbers", run: cycleNumbers },
  { id: "editor.banners", desc: "Banners", run: cycleBanners },
  { id: "theme.toggle", desc: "Light / dark", run: toggleTheme },
];

const byId = new Map(ACTIONS.map((a) => [a.id, a]));

export function describe(id: string): string {
  return byId.get(id)?.desc ?? id;
}

export function hasAction(id: string): boolean {
  return byId.has(id);
}

export function runAction(id: string) {
  const action = byId.get(id);
  if (!action) return notify.show(`Unknown action: ${id}`, "error");
  void action.run();
}

async function save(view: EditorView) {
  await saveEditor(view);
  await noteIndex.reload();
  notify.show(`"${workspace.activePath}" written`);
}

function toggleSidebar() {
  app.updateSettings({ sidebarOpen: !app.settings.sidebarOpen });
}

function toggleVim() {
  const vimMode = !app.settings.vimMode;
  app.updateSettings({ vimMode });
  notify.show(vimMode ? "Vim mode on" : "Vim mode off: Ctrl shortcuts");
}

function cycleNumbers() {
  const order = ["relative", "absolute", "off"] as const;
  const next = order[(order.indexOf(app.settings.lineNumbers) + 1) % order.length];
  app.updateSettings({ lineNumbers: next });
  notify.show(`Line numbers: ${next}`);
}

function cycleBanners() {
  const order = ["all", "daily", "off"] as const;
  const next = order[(order.indexOf(app.settings.banners) + 1) % order.length];
  app.updateSettings({ banners: next });
  notify.show(`Banners: ${next}`);
}

function toggleTheme() {
  app.updateSettings({ theme: app.settings.theme === "dark" ? "light" : "dark" });
}
