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

/**
 * Points every [[link]] to `from` at `to` instead, keeping its #heading, |label and "!" embed.
 * Matches the way links resolve: ignoring case.
 */
export function retargetLinks(markdown: string, from: string, to: string): string {
  const old = from.toLowerCase();
  return markdown.replace(LINK, (whole, embed: string, target: string, sub = "", label?: string) =>
    target.trim().toLowerCase() === old
      ? `${embed}[[${to}${sub}${label === undefined ? "" : `|${label}`}]]`
      : whole,
  );
}

export function makeLink(target: string, label?: string): string {
  return label && label !== target ? `[[${target}|${label}]]` : `[[${target}]]`;
}

/** Replaces each [[link]] and [text](address) with the words you see, for short plain-text previews. */
export function plainLinks(markdown: string): string {
  return markdown
    .replace(LINK, (_m, _embed, target: string, _sub, label?: string) => (label ?? target).trim())
    .replace(/(?<!!)\[([^\]]+)\]\([^)\s]+\)/g, "$1");
}
