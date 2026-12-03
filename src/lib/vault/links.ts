/** A [[wikilink]] as Obsidian writes it: [[Target#heading|Label]]. */
export interface WikiLink {
  target: string;
  label: string;
  embed: boolean;
}

const LINK = /(!?)\[\[([^\]|#^]+)([#^][^\]|]*)?(?:\|([^\]]+))?\]\]/g;

export function findLinks(markdown: string): WikiLink[] {
  return [...markdown.matchAll(LINK)].map((m) => ({
    target: m[2].trim(),
    label: (m[4] ?? m[2]).trim(),
    embed: m[1] === "!",
  }));
}

/** Unique link targets, in the order they first appear. */
export function linkTargets(markdown: string): string[] {
  return [...new Set(findLinks(markdown).map((l) => l.target))];
}

export function makeLink(target: string, label?: string): string {
  return label && label !== target ? `[[${target}|${label}]]` : `[[${target}]]`;
}
