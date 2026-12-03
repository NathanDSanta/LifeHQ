/** A note split into its YAML-ish header fields and its Markdown body. */
export interface ParsedNote {
  fields: Record<string, string>;
  body: string;
}

const FENCE = "---";

/**
 * Reads simple "key: value" frontmatter. Nested YAML is kept as raw text so
 * files written by Obsidian round-trip untouched.
 */
export function parseNote(text: string): ParsedNote {
  const lines = text.split("\n");
  if (lines[0]?.trim() !== FENCE) return { fields: {}, body: text };
  const end = lines.indexOf(FENCE, 1);
  if (end === -1) return { fields: {}, body: text };
  const fields: Record<string, string> = {};
  for (const line of lines.slice(1, end)) {
    const match = /^([\w-]+):\s*(.*)$/.exec(line);
    if (match) fields[match[1]] = match[2].trim();
  }
  return { fields, body: lines.slice(end + 1).join("\n") };
}

export function writeNote(note: ParsedNote): string {
  const keys = Object.keys(note.fields);
  if (keys.length === 0) return note.body;
  const header = keys.map((k) => `${k}: ${note.fields[k]}`).join("\n");
  return `${FENCE}\n${header}\n${FENCE}\n${note.body}`;
}
