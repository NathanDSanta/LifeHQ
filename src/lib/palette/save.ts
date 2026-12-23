import { openOrCreate } from "../app/create";
import { noteIndex } from "../app/noteIndex.svelte";
import { app } from "../app/state.svelte";
import { saveAll } from "../editor/editors";
import { noteTitle } from "../fs/path";
import { boardOf } from "../projects/folder";
import { addProjectTask, readProjects, takenIds, type Project } from "../projects/projects";
import { notify } from "../ui/notify.svelte";
import { addDiaryEntry } from "../vault/diary";
import { appendTask } from "../vault/tasks";
import { taskText, type QuickTask } from "./quickAdd";

export type AddKind = "task" | "diary" | "note";

/** Where tasks without a project go. */
export const INBOX = "Inbox.md";

/** "@thesis" or "@the" → the project called Thesis. */
export function projectNamed(name: string | undefined): Project | undefined {
  if (!name) return;
  const wanted = name.toLowerCase();
  const plain = (p: Project) => p.name.toLowerCase().replace(/\s+/g, "");
  const projects = readProjects(noteIndex.notes);
  return (
    projects.find((p) => plain(p) === wanted || p.key?.toLowerCase() === wanted) ??
    projects.find((p) => plain(p).startsWith(wanted))
  );
}

export async function addTask(task: QuickTask): Promise<void> {
  const vault = app.vault;
  if (!vault || !task.title) return;
  const project = projectNamed(task.project);
  const path = project ? (boardOf(project.path, noteIndex.notes) ?? project.path) : INBOX;
  await saveAll();
  const content = (await app.fileStore?.exists(path)) ? await vault.read(path) : "";
  const next = project
    ? addProjectTask(
        content,
        taskText(task),
        project.key,
        project.key ? takenIds(project.key, noteIndex.notes) : [],
      )
    : appendTask(content, taskText(task));
  await done(path, `Added to ${project?.name ?? noteTitle(path)}`, () => vault.save(path, next));
}

export async function addEntry(text: string) {
  const vault = app.vault;
  if (!vault || !text.trim()) return;
  await saveAll();
  await done("", "Added to today", () => addDiaryEntry(vault, text.trim()));
}

export function addNote(title: string) {
  if (title.trim()) return openOrCreate(title);
}

async function done(path: string, message: string, write: () => Promise<unknown>) {
  await write();
  await noteIndex.reload();
  app.changed();
  notify.show(message, "info", 4000, {
    label: "Open",
    run: () => (path ? app.open(path) : app.openDay(new Date())),
  });
}
