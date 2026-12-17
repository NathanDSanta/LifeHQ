/**
 * The states a project task goes through, and what on GitHub moves it there. Each state
 * is the character in the task's box: `- [/] Map view LIF-7` is in progress. Saved with the
 * other settings (Settings → GitHub), so every computer uses the same.
 */
export type Trigger = "commit" | "pr-draft" | "pr-open" | "pr-merged" | "pr-closed";

export const TRIGGERS: { id: Trigger; label: string }[] = [
  { id: "commit", label: "A commit or branch names it" },
  { id: "pr-draft", label: "A draft pull request" },
  { id: "pr-open", label: "A pull request is open" },
  { id: "pr-merged", label: "The pull request is merged" },
  { id: "pr-closed", label: "The pull request is closed without merging" },
];

export interface TaskState {
  /** The character in the box: " ", "/", "v", "x"… */
  mark: string;
  label: string;
  /** What moves a task here. */
  when: Trigger[];
}

/** In order: tasks only move forward on their own, except when a pull request is closed. */
export const DEFAULT_STATES: TaskState[] = [
  { mark: " ", label: "To do", when: [] },
  { mark: "/", label: "In progress", when: ["commit", "pr-draft", "pr-closed"] },
  { mark: "v", label: "Verification", when: ["pr-open"] },
  { mark: "x", label: "Done", when: ["pr-merged"] },
];

/** Cancelled tasks ("[-]") are never moved. */
export const CANCELLED = { mark: "-", label: "Cancelled" };

let current = DEFAULT_STATES;

/** Settings changed: the editor and boards follow. */
export function useStates(states: TaskState[]) {
  current = states;
}

export function states(): TaskState[] {
  return current;
}

export function stateLabel(mark: string): string {
  if (mark === CANCELLED.mark) return CANCELLED.label;
  return current.find((s) => s.mark === mark)?.label ?? (mark === "X" ? "Done" : `State “${mark}”`);
}

/** Keeps saved states usable: one character each, no repeats, " " and "x" always there. */
export function normalizeStates(saved: unknown): TaskState[] {
  if (!Array.isArray(saved)) return DEFAULT_STATES;
  const seen = new Set<string>();
  const list: TaskState[] = [];
  for (const raw of saved as Partial<TaskState>[]) {
    const mark = typeof raw?.mark === "string" ? ([...raw.mark][0] ?? "") : "";
    if (!mark || mark === "]" || mark === CANCELLED.mark || seen.has(mark)) continue;
    seen.add(mark);
    const when = Array.isArray(raw.when)
      ? raw.when.filter((t): t is Trigger => TRIGGERS.some((x) => x.id === t))
      : [];
    list.push({
      mark,
      label: typeof raw.label === "string" && raw.label.trim() ? raw.label.trim() : mark,
      when,
    });
  }
  if (!seen.has(" ")) list.unshift({ mark: " ", label: "To do", when: [] });
  if (!seen.has("x")) list.push({ mark: "x", label: "Done", when: ["pr-merged"] });
  return list;
}
