/**
 * The heart of flash.nvim: find matches on screen and give each one a short label to jump to.
 * Labels never use a letter that could continue the search, so typing more never jumps by mistake.
 */

export const LABELS = "asdfghjklqwertyuiopzxcvbnm";

export interface FlashMatch {
  from: number;
  to: number;
  label: string;
}

/** Smart case, like the config's ignorecase + smartcase: lowercase searches ignore case. */
export function findMatches(
  text: string,
  pattern: string,
  offset = 0,
): { from: number; to: number }[] {
  if (!pattern) return [];
  const caseSensitive = pattern !== pattern.toLowerCase();
  const haystack = caseSensitive ? text : text.toLowerCase();
  const needle = caseSensitive ? pattern : pattern.toLowerCase();
  const found: { from: number; to: number }[] = [];
  for (let i = haystack.indexOf(needle); i !== -1; i = haystack.indexOf(needle, i + 1)) {
    found.push({ from: offset + i, to: offset + i + needle.length });
  }
  return found;
}

/** Labels the matches nearest the cursor first, skipping letters that continue any match. */
export function labelMatches(
  text: string,
  matches: { from: number; to: number }[],
  cursor: number,
  offset = 0,
): FlashMatch[] {
  const blocked = new Set(matches.map((m) => (text[m.to - offset] ?? "").toLowerCase()));
  const labels = [...LABELS].filter((l) => !blocked.has(l));
  return [...matches]
    .sort((a, b) => Math.abs(a.from - cursor) - Math.abs(b.from - cursor))
    .slice(0, labels.length)
    .map((m, i) => ({ ...m, label: labels[i] }));
}

/** Starts of the lines worth jumping to with S: headings, list items, tasks and paragraphs. */
export function blockStarts(text: string, offset = 0): { from: number; to: number }[] {
  const starts: { from: number; to: number }[] = [];
  let pos = 0;
  let previousBlank = true;
  for (const line of text.split("\n")) {
    const blank = line.trim() === "";
    const isBlock = /^\s*(#{1,6}\s|[-*+]\s|\d+\.\s|>)/.test(line) || (previousBlank && !blank);
    if (!blank && isBlock) {
      const indent = line.length - line.trimStart().length;
      starts.push({ from: offset + pos + indent, to: offset + pos + indent + 1 });
    }
    previousBlank = blank;
    pos += line.length + 1;
  }
  return starts;
}

/** The next match after the cursor (or before it, going back), wrapping around like Vim's n and N. */
export function nextMatch(
  text: string,
  pattern: string,
  cursor: number,
  backwards = false,
): number | null {
  const all = findMatches(text, pattern);
  if (!all.length) return null;
  if (backwards) return [...all].reverse().find((m) => m.from < cursor)?.from ?? all.at(-1)!.from;
  return all.find((m) => m.from > cursor)?.from ?? all[0].from;
}
