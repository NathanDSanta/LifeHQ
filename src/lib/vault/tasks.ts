import type { NoteInfo } from "./vault";

/** A Markdown checkbox line, "- [ ] Buy milk", found somewhere in the vault. */
export interface Task {
  path: string;
  line: number;
  text: string;
  done: boolean;
}

const TASK = /^\s*[-*] \[( |x|X)\] (.*)$/;

export function findTasks(note: Pick<NoteInfo, "path" | "content">): Task[] {
  return note.content.split("\n").flatMap((raw, line) => {
    const m = TASK.exec(raw);
    return m ? [{ path: note.path, line, text: m[2].trim(), done: m[1] !== " " }] : [];
  });
}

/** Flips the checkbox on one line and returns the new note text. */
export function toggleTaskLine(content: string, line: number): string {
  const lines = content.split("\n");
  lines[line] = lines[line].replace(/\[( |x|X)\]/, (box) => (box === "[ ]" ? "[x]" : "[ ]"));
  return lines.join("\n");
}

export function appendTask(content: string, text: string): string {
  const sep = content === "" || content.endsWith("\n") ? "" : "\n";
  return `${content}${sep}- [ ] ${text}\n`;
}
