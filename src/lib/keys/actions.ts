import type { EditorView } from "@codemirror/view";
import { newContact, newNote, newPlaceNote, newProject } from "../app/create";
import { noteIndex } from "../app/noteIndex.svelte";
import { app } from "../app/state.svelte";
import { ui } from "../app/ui.svelte";
import { addDays } from "../dashboard/calendar";
import { activeEditor, saveEditor } from "../editor/editors";
import { flash, type FlashMode } from "../editor/flash.svelte";
import { toggleCheckbox } from "../editor/livePreview";
import { parentOf } from "../fs/path";
import { graphState } from "../graph/graphStore.svelte";
import { music } from "../music/player.svelte";
import { studyTimer } from "../timer/timer.svelte";
import { notify } from "../ui/notify.svelte";
import { insertStamp } from "../vault/daily";
import { diaryDay } from "../vault/tasks";
import { workspace } from "../workspace/workspace.svelte";

/** Opens the graph page: of the whole vault, or around one note. */
function openGraph(focus: string | null) {
  graphState.focus = focus;
  app.go("graph");
}

/** Something the app can do: listed in "Find or do", and free to have a shortcut. */
export interface Action {
  id: string;
  desc: string;
  icon: string;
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

/** The folder of the open note, where a new one goes; diary folders are only for days. */
function here(): string {
  const path = workspace.active?.kind === "note" ? (workspace.active.path ?? "") : "";
  return diaryDay(path) ? "" : parentOf(path);
}

export const ACTIONS: Action[] = [
  { id: "palette.open", desc: "Find or do", icon: "search", run: () => (ui.palette = "") },
  {
    id: "quickadd.open",
    desc: "Add a task or a thought",
    icon: "plus",
    run: () => (ui.quickAdd = ""),
  },
  { id: "note.new", desc: "New note", icon: "file-plus", run: () => newNote(here()) },
  { id: "contact.new", desc: "New person", icon: "user-round", run: () => newContact() },
  { id: "place.new", desc: "New place", icon: "map-pin", run: () => newPlaceNote() },
  { id: "project.new", desc: "New project", icon: "folder-kanban", run: () => newProject() },
  { id: "view.today", desc: "Today", icon: "sun", run: () => app.go("today") },
  { id: "view.tasks", desc: "Tasks", icon: "square-check", run: () => app.go("tasks") },
  { id: "view.planner", desc: "Calendar", icon: "calendar-days", run: () => app.go("planner") },
  { id: "view.map", desc: "Map", icon: "map", run: () => app.go("map") },
  { id: "view.projects", desc: "Projects", icon: "kanban", run: () => app.go("projects") },
  { id: "view.github", desc: "GitHub", icon: "git-branch", run: () => app.go("github") },
  {
    id: "view.dashboard",
    desc: "Dashboard",
    icon: "layout-dashboard",
    run: () => app.go("dashboard"),
  },
  { id: "view.hobbies", desc: "Hobbies", icon: "sprout", run: () => app.go("hobbies") },
  { id: "view.music", desc: "Music", icon: "music", run: () => app.go("music") },
  { id: "view.graph", desc: "Graph of all notes", icon: "waypoints", run: () => openGraph(null) },
  {
    id: "graph.local",
    desc: "Graph around this note",
    icon: "waypoints",
    run: () => openGraph(workspace.activePath),
  },
  { id: "view.settings", desc: "Settings", icon: "settings", run: () => app.go("settings") },
  { id: "view.keys", desc: "Keyboard shortcuts", icon: "keyboard", run: () => app.go("keys") },
  { id: "nav.back", desc: "Back", icon: "arrow-left", run: () => workspace.travel(-1) },
  { id: "nav.forward", desc: "Forward", icon: "arrow-right", run: () => workspace.travel(1) },
  {
    id: "diary.today",
    desc: "Write in today's diary",
    icon: "notebook-pen",
    run: () => app.openDay(new Date()),
  },
  { id: "diary.prev", desc: "Previous day", icon: "chevron-left", run: shiftDay(-1) },
  { id: "diary.next", desc: "Next day", icon: "chevron-right", run: shiftDay(1) },
  { id: "diary.stamp", desc: "Stamp the time", icon: "clock", run: withEditor(stamp) },
  {
    id: "task.toggle",
    desc: "Tick the task on this line",
    icon: "square-check",
    run: withEditor((v) => toggleCheckbox(v, v.state.selection.main.head)),
  },
  { id: "flash.jump", desc: "Jump to a word", icon: "crosshair", run: startFlash("jump") },
  { id: "flash.blocks", desc: "Jump to a paragraph", icon: "crosshair", run: startFlash("blocks") },
  { id: "flash.search", desc: "Find in this note", icon: "search", run: startFlash("search") },
  {
    id: "flash.next",
    desc: "Next match",
    icon: "arrow-down",
    run: withEditor((v) => flash.repeat(v, false)),
  },
  {
    id: "flash.prev",
    desc: "Previous match",
    icon: "arrow-up",
    run: withEditor((v) => flash.repeat(v, true)),
  },
  { id: "file.save", desc: "Save now", icon: "hard-drive", run: withEditor(save) },
  { id: "tab.close", desc: "Close this tab", icon: "x", run: () => workspace.close() },
  { id: "tab.next", desc: "Next tab", icon: "arrow-right", run: () => workspace.cycle(1) },
  { id: "tab.prev", desc: "Previous tab", icon: "arrow-left", run: () => workspace.cycle(-1) },
  {
    id: "pane.vsplit",
    desc: "Split to the right",
    icon: "panel-right",
    run: () => workspace.split("vertical"),
  },
  {
    id: "pane.hsplit",
    desc: "Split below",
    icon: "panel-bottom",
    run: () => workspace.split("horizontal"),
  },
  {
    id: "pane.left",
    desc: "Go to the left pane",
    icon: "arrow-left",
    run: () => workspace.move("left"),
  },
  {
    id: "pane.right",
    desc: "Go to the right pane",
    icon: "arrow-right",
    run: () => workspace.move("right"),
  },
  {
    id: "pane.up",
    desc: "Go to the upper pane",
    icon: "arrow-up",
    run: () => workspace.move("up"),
  },
  {
    id: "pane.down",
    desc: "Go to the lower pane",
    icon: "arrow-down",
    run: () => workspace.move("down"),
  },
  { id: "pane.close", desc: "Close this pane", icon: "x", run: () => workspace.closePane() },
  {
    id: "sidebar.toggle",
    desc: "Show or hide the sidebar",
    icon: "panel-left",
    run: () => app.updateSettings({ sidebarOpen: !app.settings.sidebarOpen }),
  },
  { id: "timer.open", desc: "Timer", icon: "timer", run: () => (ui.timer = true) },
  {
    id: "timer.toggle",
    desc: "Pause or resume the timer",
    icon: "pause",
    run: () => (studyTimer.running ? studyTimer.toggle() : (ui.timer = true)),
  },
  { id: "music.toggle", desc: "Play or pause", icon: "play", run: () => music.toggle() },
  { id: "music.next", desc: "Next track", icon: "skip-forward", run: () => music.next() },
  { id: "music.prev", desc: "Previous track", icon: "skip-back", run: () => music.previous() },
  { id: "theme.toggle", desc: "Switch light and dark", icon: "moon", run: toggleTheme },
];

export function runAction(id: string) {
  const action = ACTIONS.find((a) => a.id === id);
  if (!action) return notify.show(`Unknown action: ${id}`, "error");
  void action.run();
}

async function save(view: EditorView) {
  await saveEditor(view);
  await noteIndex.reload();
  notify.show("Saved");
}

function toggleTheme() {
  app.updateSettings({ theme: app.settings.theme === "dark" ? "light" : "dark" });
}
