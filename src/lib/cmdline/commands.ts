import { newPlace } from "../places/places";
import { planner } from "../planner/plannerStore.svelte";
import { github } from "../github/githubStore.svelte";
import { board } from "../projects/openBoard";
import { Vim, getCM } from "@replit/codemirror-vim";
import { app } from "../app/state.svelte";
import { noteIndex } from "../app/noteIndex.svelte";
import { ui } from "../app/ui.svelte";
import { activeEditor, saveAll, saveEditor } from "../editor/editors";
import { joinPath, parentOf } from "../fs/path";
import { hasAction, runAction } from "../keys/actions";
import { normalizeToken, parseSequence } from "../keys/keyname";
import { setField } from "../notes/banner";
import { contactTemplate } from "../notes/contact";
import { noteIcons } from "../sidebar/icons.svelte";
import { NOTE_ICONS } from "../ui/icons/catalog";
import { workspace } from "../workspace/workspace.svelte";
import { badName, deleteEntry, moveEntry, moveInto, trashEntry } from "../app/fileActions";
import { findSpec, parseEx, type ExSpec } from "./ex";
import { notify } from "./notify.svelte";

export interface ExCommand extends ExSpec {
  run: (args: string, bang: boolean) => unknown;
}

const editor = () => activeEditor(workspace.activePath);

/** Finds a note by title or path, or null. */
function findNote(name: string): string | null {
  const clean = name.replace(/\.md$/, "");
  return noteIndex.resolve(clean);
}

/** Opens a note by name, creating it (in the open note's folder) when it does not exist. */
async function openOrCreate(name: string): Promise<string | null> {
  if (!name) return null;
  const found = findNote(name);
  if (found) return found;
  const folder = name.includes("/") ? parentOf(name) : parentOf(workspace.activePath ?? "");
  const title = name.slice(name.lastIndexOf("/") + 1).replace(/\.md$/, "");
  const path = await app.vault!.createNote(folder, title);
  await noteIndex.reload();
  app.changed();
  return path;
}

async function edit(args: string) {
  if (!args) return notify.show("E32: No file name", "error");
  const path = await openOrCreate(args);
  if (path) app.open(path);
}

async function split(kind: "vertical" | "horizontal", args: string) {
  const path = args ? await openOrCreate(args) : null;
  workspace.split(kind, path ? { kind: "note", path } : undefined);
}

async function write() {
  const view = editor();
  if (view) await saveEditor(view);
  else await saveAll();
  await noteIndex.reload();
  if (workspace.activePath) notify.show(`"${workspace.activePath}" written`);
}

async function saveAs(args: string) {
  const current = workspace.activePath;
  if (!current || !args) return notify.show("Usage: :saveas Folder/New name", "error");
  await write();
  const target = joinPath(args.endsWith(".md") ? args : `${args}.md`);
  await app.vault!.save(target, await app.vault!.read(current));
  await noteIndex.reload();
  app.changed();
  workspace.replace({ kind: "note", path: target });
}

/** :set vim, :set novim, :set rnu, :set nu, :set nonu, :set banners=daily, :set theme=light */
async function set(args: string) {
  const [name, value] = args.split("=").map((s) => s.trim());
  const patches: Record<string, () => unknown> = {
    vim: () => app.updateSettings({ vimMode: true }),
    novim: () => app.updateSettings({ vimMode: false }),
    rnu: () => app.updateSettings({ lineNumbers: "relative" }),
    relativenumber: () => app.updateSettings({ lineNumbers: "relative" }),
    nu: () => app.updateSettings({ lineNumbers: "absolute" }),
    number: () => app.updateSettings({ lineNumbers: "absolute" }),
    nonu: () => app.updateSettings({ lineNumbers: "off" }),
    nornu: () => app.updateSettings({ lineNumbers: "absolute" }),
    banners: () => app.updateSettings({ banners: (value as "all") || "all" }),
    nobanners: () => app.updateSettings({ banners: "off" }),
    theme: () => app.updateSettings({ theme: value === "light" ? "light" : "dark" }),
  };
  const patch = patches[name];
  if (!patch) return notify.show(`E518: Unknown option: ${name}`, "error");
  await patch();
}

/** :map <leader>x action.id — leader maps go to the leader table, the rest to Ctrl shortcuts. */
async function map(args: string) {
  const [lhs, action] = args.split(/\s+/);
  if (!lhs) return (ui.helpOpen = true);
  if (!action || !hasAction(action)) return notify.show(`Unknown action: ${action ?? ""}`, "error");
  await setMap(lhs, action);
  notify.show(`${lhs} → ${action}`);
}

async function unmap(args: string) {
  if (!args) return notify.show("Usage: :unmap <leader>x", "error");
  await setMap(args.trim(), "");
  notify.show(`${args.trim()} unmapped`);
}

async function setMap(lhs: string, action: string) {
  const keys = parseSequence(lhs).map(normalizeToken).join("");
  const table = keys.startsWith("<leader>") ? "leader" : "ctrl";
  const keymaps = plainCopy(app.settings.keymaps);
  keymaps[table][keys] = action;
  await app.updateSettings({ keymaps });
}

function plainCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** :Banner https://… sets the note's banner image; :Banner! removes it. */
async function banner(args: string, bang: boolean) {
  const path = workspace.activePath;
  if (!path) return notify.show("Open a note first", "warn");
  await saveAll();
  const content = await app.vault!.read(path);
  await app.vault!.save(path, setField(content, "banner", bang || !args ? null : args));
  await noteIndex.reload();
  app.changed();
}

/** :Contact Name opens that person's note in People/, creating it the first time. */
async function contact(args: string) {
  const name = args.trim();
  if (!name || !app.vault) return notify.show("Give a name: :Contact Ana Ruiz", "warn");
  const path = joinPath("People", `${name}.md`);
  if (!(await app.fileStore?.exists(path))) {
    await app.vault.save(path, contactTemplate(name));
    await noteIndex.reload();
  }
  app.open(path);
}

/** :Place Name opens that place's note in Places/, creating it the first time. */
async function place(args: string) {
  const name = args.trim();
  if (!name || !app.vault) return notify.show("Give a name: :Place Uni", "warn");
  const { path, content } = newPlace({ name });
  if (!(await app.fileStore?.exists(path))) {
    await app.vault.save(path, content);
    await noteIndex.reload();
  }
  app.open(path);
}

/** :Icon heart gives the open note another sidebar icon; :Icon! puts the default back. */
async function icon(args: string, bang: boolean) {
  const path = workspace.activePath;
  if (!path) return notify.show("Open a note first", "warn");
  const name = args.trim().toLowerCase();
  if (bang || !name) return noteIcons.set(path, null);
  if (!(name in NOTE_ICONS)) return notify.show(`No icon called ${name}`, "warn");
  await noteIcons.set(path, name);
}

/** :Delete moves the open note to the trash (asks first); :Delete! does not ask. */
async function deleteNote(_args: string, bang: boolean) {
  const path = workspace.activePath;
  if (!path) return notify.show("Open a note first", "warn");
  if (bang) await trashEntry(path);
  else await deleteEntry(path, false);
}

/** :Rename New name renames the open note and fixes every link to it. */
async function renameNote(args: string) {
  const path = workspace.activePath;
  if (!path) return notify.show("Open a note first", "warn");
  const name = args.trim().replace(/\.md$/i, "");
  const problem = badName(name);
  if (problem) return notify.show(problem, "warn");
  await moveEntry(path, joinPath(parentOf(path), `${name}.md`));
}

/** :Move Folder/Inside moves the open note into a folder ("" or / for the top level). */
async function moveNote(args: string) {
  const path = workspace.activePath;
  if (!path) return notify.show("Open a note first", "warn");
  await moveInto(path, joinPath(args.trim()));
}

/** :mkdir Folder/Inside makes a folder. */
async function mkdir(args: string) {
  const path = joinPath(args.trim());
  if (!path) return notify.show("Usage: :mkdir Folder", "warn");
  await app.vault!.createFolder(path);
  app.changed();
}

async function day(args: string) {
  if (!args) return app.openDay(new Date());
  const offset = /^[+-]\d+$/.test(args) ? Number(args) : null;
  const date =
    offset !== null ? new Date(Date.now() + offset * 86_400_000) : new Date(`${args}T12:00`);
  if (Number.isNaN(date.getTime())) return notify.show(`Not a date: ${args}`, "error");
  return app.openDay(date);
}

export const COMMANDS: ExCommand[] = [
  { name: "write", short: "w", desc: "Save the note", run: write },
  { name: "quit", short: "q", desc: "Close the tab", run: () => workspace.close() },
  { name: "wq", desc: "Save and close", run: async () => (await write(), workspace.close()) },
  {
    name: "xit",
    short: "x",
    desc: "Save and close",
    run: async () => (await write(), workspace.close()),
  },
  { name: "qall", short: "qa", desc: "Close every tab", run: () => workspace.reset() },
  { name: "wall", short: "wa", desc: "Save all notes", run: () => saveAll() },
  { name: "edit", short: "e", desc: "Open or create a note", complete: "note", run: edit },
  { name: "enew", short: "ene", desc: "New note: :enew Title", run: edit },
  { name: "saveas", short: "sav", desc: "Save a copy as", complete: "note", run: saveAs },
  {
    name: "vsplit",
    short: "vs",
    desc: "Split to the right",
    complete: "note",
    run: (a) => split("vertical", a),
  },
  {
    name: "split",
    short: "sp",
    desc: "Split below",
    complete: "note",
    run: (a) => split("horizontal", a),
  },
  { name: "hsplit", desc: "Split below", complete: "note", run: (a) => split("horizontal", a) },
  { name: "bnext", short: "bn", desc: "Next tab", run: () => workspace.cycle(1) },
  { name: "bprevious", short: "bp", desc: "Previous tab", run: () => workspace.cycle(-1) },
  { name: "bdelete", short: "bd", desc: "Close the tab", run: () => workspace.close() },
  { name: "tabnext", short: "tabn", desc: "Next tab", run: () => workspace.cycle(1) },
  { name: "tabprevious", short: "tabp", desc: "Previous tab", run: () => workspace.cycle(-1) },
  { name: "close", short: "clo", desc: "Close the window", run: () => workspace.closePane() },
  { name: "only", short: "on", desc: "Keep only this window", run: () => workspace.only() },
  {
    name: "set",
    short: "se",
    desc: "vim, novim, rnu, nu, nonu, banners=…, theme=…",
    complete: "set",
    run: set,
  },
  { name: "map", desc: "Map keys to an action", complete: "action", run: map },
  { name: "unmap", short: "unm", desc: "Remove a mapping", run: unmap },
  { name: "Today", desc: "Today's diary (or :Today +1, :Today 2026-12-24)", run: day },
  { name: "Dashboard", desc: "Open the dashboard", run: () => app.go("dashboard") },
  { name: "Tasks", desc: "Open the tasks list", run: () => app.go("tasks") },
  { name: "Music", desc: "Open the music page", run: () => app.go("music") },
  { name: "Settings", desc: "Open settings", run: () => app.go("settings") },
  { name: "Hub", desc: "Open the 3D hub", run: () => runAction("view.hub") },
  { name: "Profile", desc: "Your profile", run: () => runAction("profile.open") },
  { name: "Explore", desc: "Show the vault sidebar", run: () => runAction("sidebar.files") },
  { name: "Contact", desc: "New contact or open one: :Contact Name", run: contact },
  { name: "Place", desc: "New place or open one: :Place Name", run: place },
  { name: "Map", desc: "Open the map of your places", run: () => app.go("map") },
  {
    name: "Timetable",
    desc: "Your week, planned around your timetable",
    run: () => app.go("planner"),
  },
  {
    name: "Hobbies",
    desc: "Your hobbies and the time each one gets",
    run: () => app.go("hobbies"),
  },
  { name: "Plan", desc: "Plan the week again now", run: () => void planner.run() },
  { name: "Board", desc: "A project's board: this note's, or :Board Name", run: board },
  {
    name: "GitHub",
    desc: "GitHub settings (GitHub! reads GitHub now)",
    run: (_, bang) => (bang ? void github.sync() : ui.openSettings("github")),
  },
  { name: "Graph", desc: "Open the graph of your notes", run: () => app.go("graph") },
  { name: "Rename", desc: "Rename this note (links follow)", run: renameNote },
  { name: "Move", desc: "Move this note: :Move Folder", complete: "folder", run: moveNote },
  { name: "Delete", desc: "Delete this note (Delete! skips asking)", run: deleteNote },
  { name: "mkdir", desc: "New folder: :mkdir Folder", run: mkdir },
  { name: "Icon", desc: "Sidebar icon for this note (Icon! resets)", run: icon },
  { name: "Banner", desc: "Set the banner image (Banner! removes it)", run: banner },
  { name: "Keys", desc: "Show every keymap", run: () => (ui.helpOpen = true) },
];

/** Runs a ":" line. Anything LifeHQ does not know goes to Vim in the open note (:s, :g, :12…). */
export async function runEx(input: string) {
  const { name, bang, args } = parseEx(input);
  if (!name) return;
  const spec = findSpec(COMMANDS, name);
  if (spec) return spec.run(args, bang);
  if (hasAction(name)) return runAction(name);
  const view = editor();
  const cm = view && getCM(view);
  if (!cm) return notify.show(`E492: Not an editor command: ${input}`, "error");
  try {
    Vim.handleEx(cm as Parameters<typeof Vim.handleEx>[0], input.replace(/^:/, ""));
  } catch (error) {
    notify.show(String(error), "error");
  }
}
