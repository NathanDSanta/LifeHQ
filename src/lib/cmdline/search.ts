import { plainLinks } from "../vault/links";
import { parentOf } from "../fs/path";

export interface SearchNote {
  path: string;
  title: string;
  content: string;
}

export interface SearchResult {
  path: string;
  title: string;
  folder: string;
  preview: string;
  score: number;
}

/** Notes matching the query, best first: title matches beat path matches beat text matches. */
export function searchNotes(notes: SearchNote[], query: string, limit = 8): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return notes
    .map((note) => ({ note, score: scoreNote(note, q) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.note.title.localeCompare(b.note.title))
    .slice(0, limit)
    .map(({ note, score }) => ({
      path: note.path,
      title: note.title,
      folder: parentOf(note.path) || "/",
      preview: firstParagraph(note.content),
      score,
    }));
}

function scoreNote(note: SearchNote, q: string): number {
  const title = note.title.toLowerCase();
  if (title === q) return 100;
  if (title.startsWith(q)) return 80;
  if (title.includes(q)) return 60;
  if (note.path.toLowerCase().includes(q)) return 40;
  if (isSubsequence(q, title)) return 30;
  if (note.content.toLowerCase().includes(q)) return 20;
  return 0;
}

/** "lhq" matches "LifeHQ": the letters appear in order. */
export function isSubsequence(needle: string, haystack: string): boolean {
  let i = 0;
  for (const ch of haystack) if (ch === needle[i]) i++;
  return i === needle.length;
}

/** The first lines of real text in a note, without frontmatter, headings or Markdown marks. */
export function firstParagraph(content: string, max = 160): string {
  const body = content.replace(/^---\n[\s\S]*?\n---\n/, "").replace(/%%[\s\S]*?%%/g, "");
  const lines: string[] = [];
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    if (!line) {
      if (lines.length) break;
      continue;
    }
    if (/^#{1,6}\s/.test(line) || /^(---|```)/.test(line)) {
      if (lines.length) break;
      continue;
    }
    lines.push(cleanLine(line));
  }
  const text = lines.join(" ");
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function cleanLine(line: string): string {
  return plainLinks(line)
    .replace(/^[-*+] \[( |x|X)\] /, "")
    .replace(/^([-*+]|\d+\.) /, "")
    .replace(/^> ?/, "")
    .replace(/(\*\*|__|\*|_|`|~~)/g, "");
}
