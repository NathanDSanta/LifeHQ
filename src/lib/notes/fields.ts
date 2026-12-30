/** ISO-8601 week number (weeks start Monday; week 1 holds the first Thursday). */
export function isoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

/**
 * Sets or clears one frontmatter field, adding a frontmatter block if the note has none. A
 * list is written one item to a line, as Obsidian does.
 */
export function setField(content: string, key: string, value: string | string[] | null): string {
  const written =
    value === null
      ? []
      : Array.isArray(value)
        ? [`${key}:`, ...value.map((v) => `  - ${quote(v)}`)]
        : [`${key}: ${value}`];
  if (!content.startsWith("---\n"))
    return value === null ? content : `---\n${written.join("\n")}\n---\n${content}`;
  const lines = content.split("\n");
  const end = lines.indexOf("---", 1);
  const at = lines.slice(1, end).findIndex((l) => l.startsWith(`${key}:`)) + 1;
  if (at) lines.splice(at, 1 + itemsUnder(lines, at).length, ...written);
  else lines.splice(end, 0, ...written);
  return lines.join("\n");
}

/** The lines of a list that follow its field's own. */
function itemsUnder(lines: string[], at: number): string[] {
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((l) => !/^(\s+\S|-\s)/.test(l));
  return end === -1 ? rest : rest.slice(0, end);
}

/** A field with several values: one to a line, [between, brackets], or just with commas. */
export function listField(content: string, key: string): string[] {
  if (!content.startsWith("---\n")) return [];
  const lines = content.split("\n");
  const end = lines.indexOf("---", 1);
  const at = lines.slice(1, end).findIndex((l) => l.startsWith(`${key}:`)) + 1;
  if (!at) return [];
  const own = lines[at].slice(key.length + 1).trim();
  const items = own
    ? own.replace(/^\[(.*)\]$/, "$1").split(",")
    : itemsUnder(lines, at).map((l) => l.replace(/^\s*-\s*/, ""));
  return [...new Set(items.map((i) => unquote(i.trim())).filter(Boolean))];
}

/** Quotes what YAML would read as something else than words. */
const quote = (text: string) =>
  /^\p{L}[\p{L}\p{N} '’-]*$/u.test(text) && !/^(true|false|null|yes|no)$/i.test(text)
    ? text
    : `"${text.replace(/"/g, "'")}"`;

/** A field's value without the quotes YAML allows around it. */
export function unquote(value: string): string {
  return value.replace(/^["']|["']$/g, "").trim();
}
