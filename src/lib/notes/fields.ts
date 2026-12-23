/** ISO-8601 week number (weeks start Monday; week 1 holds the first Thursday). */
export function isoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

/** Sets or clears one frontmatter field, adding a frontmatter block if the note has none. */
export function setField(content: string, key: string, value: string | null): string {
  const hasHeader = content.startsWith("---\n");
  if (!hasHeader && value === null) return content;
  if (!hasHeader) return `---\n${key}: ${value}\n---\n${content}`;
  const lines = content.split("\n");
  const end = lines.indexOf("---", 1);
  const at = lines.slice(1, end).findIndex((l) => l.startsWith(`${key}:`));
  if (value === null) {
    if (at !== -1) lines.splice(at + 1, 1);
  } else if (at !== -1) lines[at + 1] = `${key}: ${value}`;
  else lines.splice(end, 0, `${key}: ${value}`);
  return lines.join("\n");
}

/** A field's value without the quotes YAML allows around it. */
export function unquote(value: string): string {
  return value.replace(/^["']|["']$/g, "").trim();
}
