import type { EditorView } from "@codemirror/view";

/** Every open note editor, so commands like :w or <leader>y can find the one you are in. */
const open = new Map<EditorView, { path: string; save: () => Promise<void> }>();
let lastFocused: EditorView | null = null;

export function registerEditor(view: EditorView, path: string, save: () => Promise<void>) {
  open.set(view, { path, save });
}

export function unregisterEditor(view: EditorView) {
  open.delete(view);
  if (lastFocused === view) lastFocused = null;
}

export function markFocused(view: EditorView) {
  lastFocused = view;
}

/** The editor of the note in the focused pane: the last one you typed in, if it shows that note. */
export function activeEditor(activePath: string | null): EditorView | null {
  if (!activePath) return null;
  if (lastFocused && open.get(lastFocused)?.path === activePath) return lastFocused;
  for (const [view, info] of open) if (info.path === activePath) return view;
  return null;
}

export function saveEditor(view: EditorView): Promise<void> {
  return open.get(view)?.save() ?? Promise.resolve();
}

export async function saveAll(): Promise<void> {
  await Promise.all([...open.values()].map((e) => e.save()));
}
