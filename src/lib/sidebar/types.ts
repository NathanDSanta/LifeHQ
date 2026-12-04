import { parseNote } from "../vault/frontmatter";

export interface TypeGroup<T> {
  type: string;
  notes: T[];
}

/** Groups notes by the `type:` in their frontmatter; notes without one go under "note". */
export function notesByType<T extends { title: string; content: string }>(
  notes: T[],
): TypeGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const note of notes) {
    const type = parseNote(note.content).fields.type?.replace(/^["']|["']$/g, "") || "note";
    groups.set(type, [...(groups.get(type) ?? []), note]);
  }
  return [...groups.entries()]
    .map(([type, list]) => ({ type, notes: list.sort((a, b) => a.title.localeCompare(b.title)) }))
    .sort((a, b) => a.type.localeCompare(b.type));
}
