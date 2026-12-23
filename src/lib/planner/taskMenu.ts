import { app } from "../app/state.svelte";
import { noteIndex } from "../app/noteIndex.svelte";
import { addDays } from "../dashboard/calendar";
import { saveAll } from "../editor/editors";
import { findDate } from "../palette/dates";
import { CANCELLED, states } from "../projects/states";
import { dialog } from "../ui/dialog.svelte";
import { contextMenu, type MenuEntry } from "../ui/menu.svelte";
import { notify } from "../ui/notify.svelte";
import { isoDate } from "../vault/daily";
import { formatDuration, parseDuration } from "../vault/duration";
import { setTaskMark } from "../vault/tasks";
import { PRIORITIES, taskMeta } from "./items";
import { editTaskLine, type TaskEdit } from "./taskEdit";

/** A task by where it is written. */
export interface TaskSpot {
  path: string;
  line: number;
  mark?: string;
  due?: string;
}

/** Reads a note, changes it and saves it, after saving anything still being typed. */
export async function changeNote(path: string, change: (content: string) => string) {
  const vault = app.vault;
  if (!vault) return;
  await saveAll();
  const content = await vault.read(path);
  const next = change(content);
  if (next === content) return;
  await vault.save(path, next);
  await noteIndex.reload();
  app.changed();
}

function changeLine(task: TaskSpot, change: (line: string) => string) {
  return changeNote(task.path, (content) => {
    const lines = content.split("\n");
    lines[task.line] = change(lines[task.line]);
    return lines.join("\n");
  });
}

export function editTask(task: TaskSpot, edit: TaskEdit) {
  return changeLine(task, (line) => editTaskLine(line, edit));
}

export function markTask(task: TaskSpot, mark: string) {
  return changeNote(task.path, (content) => setTaskMark(content, task.line, mark));
}

export async function deleteTask(task: TaskSpot) {
  let before = "";
  await changeNote(task.path, (content) => {
    before = content;
    return content
      .split("\n")
      .filter((_, i) => i !== task.line)
      .join("\n");
  });
  notify.show("Task deleted", "info", 6000, {
    label: "Undo",
    run: () => changeNote(task.path, () => before),
  });
}

async function askDay(task: TaskSpot) {
  const answer = await dialog.prompt({
    title: "Due when?",
    placeholder: "friday, 24 dec, in 3 days",
    confirm: "Set",
    value: "",
  });
  if (!answer?.trim()) return;
  const day = findDate(answer, new Date());
  if (!day) return notify.show(`“${answer}” isn't a day I know`, "warn");
  await editTask(task, { due: day.date });
}

async function askLength(task: TaskSpot, now: number | null) {
  const answer = await dialog.prompt({
    title: "How long does it take?",
    placeholder: "45m, 2h, 1h30",
    confirm: "Set",
    value: now ? formatDuration(now) : "",
  });
  if (answer === null) return;
  const minutes = answer.trim() ? parseDuration(answer) : null;
  if (answer.trim() && !minutes) return notify.show("Write it like 45m or 2h", "warn");
  await editTask(task, { minutes });
}

/** Right-click on a task, wherever it shows up. */
export function taskMenu(
  task: TaskSpot,
  move: (mark: string) => unknown = (mark) => markTask(task, mark),
): MenuEntry[] {
  const content = noteIndex.notes.find((n) => n.path === task.path)?.content ?? "";
  const meta = taskMeta(content.split("\n")[task.line] ?? "");
  const day = (away: number) => isoDate(addDays(new Date(), away));
  const pick = (on: boolean) => (on ? "square-check" : undefined);
  return [
    { label: "Open its note", icon: "file-text", run: () => app.open(task.path, task.line) },
    "-",
    {
      label: "Due…",
      icon: "calendar-days",
      run: () =>
        contextMenu.next([
          { label: "Today", run: () => editTask(task, { due: day(0) }) },
          { label: "Tomorrow", run: () => editTask(task, { due: day(1) }) },
          { label: "In a week", run: () => editTask(task, { due: day(7) }) },
          { label: "Another day…", run: () => askDay(task) },
          ...(task.due
            ? ["-" as const, { label: "No date", run: () => editTask(task, { due: null }) }]
            : []),
        ]),
    },
    {
      label: "Priority…",
      icon: "flag",
      run: () =>
        contextMenu.next(
          PRIORITIES.map((p) => ({
            label: p.label,
            icon: pick(p.value === meta.priority),
            run: () => editTask(task, { priority: p.id }),
          })),
        ),
    },
    {
      label: "Length…",
      icon: "timer",
      hint: meta.minutes ? formatDuration(meta.minutes) : undefined,
      run: () => askLength(task, meta.minutes),
    },
    {
      label: "Move to…",
      icon: "kanban",
      run: () =>
        contextMenu.next(
          [...states(), CANCELLED].map((s) => ({
            label: s.label,
            icon: pick(s.mark === task.mark?.toLowerCase()),
            run: () => move(s.mark),
          })),
        ),
    },
    {
      label: "Skippable",
      icon: meta.skippable ? "square-check" : "square",
      run: () => editTask(task, { skippable: !meta.skippable }),
    },
    "-",
    { label: "Delete", icon: "trash-2", danger: true, run: () => deleteTask(task) },
  ];
}
