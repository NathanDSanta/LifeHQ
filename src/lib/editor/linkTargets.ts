import { baseName, noteTitle, parentOf } from "../fs/path";
import { isSubsequence } from "../cmdline/search";

/** Something a [[link]] can point at: a note, or any other file such as a picture. */
export interface LinkTarget {
  /** What goes between the brackets. */
  insert: string;
  label: string;
  /** Folder, shown greyed out next to the label. */
  detail: string;
  kind: "note" | "file" | "heading" | "new";
}

export interface LinkSources {
  notes: { path: string; content: string }[];
  /** Every file in the vault, notes included. */
  files: string[];
}

/** Notes and files whose name fits what you typed after [[, best first. */
export function suggestTargets(sources: LinkSources, query: string, limit = 40): LinkTarget[] {
  const q = query.trim().toLowerCase();
  const titles = new Map<string, number>();
  for (const n of sources.notes) {
    const t = noteTitle(n.path).toLowerCase();
    titles.set(t, (titles.get(t) ?? 0) + 1);
  }
  const notes = sources.notes.map((n): LinkTarget & { score: number } => {
    const title = noteTitle(n.path);
    // A title used twice needs its folder too, or the link could open the wrong note.
    const unique = titles.get(title.toLowerCase()) === 1;
    return {
      insert: unique ? title : n.path.replace(/\.md$/i, ""),
      label: title,
      detail: parentOf(n.path),
      kind: "note",
      score: score(title, n.path, q) + 1, // notes before other files on a tie
    };
  });
  const files = sources.files
    .filter((f) => !/\.md$/i.test(f))
    .map((f): LinkTarget & { score: number } => ({
      insert: baseName(f),
      label: baseName(f),
      detail: parentOf(f),
      kind: "file",
      score: score(baseName(f), f, q),
    }));
  const ranked = [...notes, ...files]
    .filter((t) => !q || t.score > 1)
    .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label))
    .slice(0, limit)
    .map(({ score: _score, ...t }) => t);
  const exact = ranked.some((t) => t.label.toLowerCase() === q);
  if (q && !exact) {
    ranked.push({ insert: query.trim(), label: query.trim(), detail: "new note", kind: "new" });
  }
  return ranked;
}

function score(name: string, path: string, q: string): number {
  if (!q) return 10;
  const lower = name.toLowerCase();
  if (lower === q) return 100;
  if (lower.startsWith(q)) return 80;
  if (lower.includes(q)) return 60;
  if (path.toLowerCase().includes(q)) return 40;
  if (isSubsequence(q, lower)) return 30;
  return 0;
}

/** Headings of a note, for [[Note#…]]. */
export function suggestHeadings(content: string, note: string, query: string): LinkTarget[] {
  const q = query.toLowerCase();
  return [...content.matchAll(/^#{1,6}[ \t]+(.+?)\s*#*$/gm)]
    .map((m) => m[1].trim())
    .filter((h) => h.toLowerCase().includes(q))
    .map((h) => ({ insert: `${note}#${h}`, label: h, detail: note, kind: "heading" as const }));
}
