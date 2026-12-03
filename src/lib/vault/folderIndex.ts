import type { Entry } from "../fs/types";
import { joinPath, noteTitle } from "../fs/path";

/** A folder with this file is "indexed": it becomes a hub that links to everything inside. */
export const INDEX_FILE = "Index.md";
const BEGIN = "%% Begin LifeHQ index %%";
const END = "%% End LifeHQ index %%";

export function indexPath(folder: string): string {
  return joinPath(folder, INDEX_FILE);
}

export function isIndexFile(path: string): boolean {
  return path === INDEX_FILE || path.endsWith("/" + INDEX_FILE);
}

/** The generated list of links: notes as [[links]], indexed sub-folders as links to their index. */
export function indexList(children: Entry[], indexedFolders: Set<string>): string {
  const lines = children
    .filter((c) => !isIndexFile(c.path))
    .filter((c) => c.isDir || c.name.endsWith(".md"))
    .map((c) => {
      if (!c.isDir) return `- [[${noteTitle(c.path)}]]`;
      return indexedFolders.has(c.path) ? `- [[${c.path}/Index|${c.name}]]` : `- ${c.name}/`;
    });
  return [BEGIN, ...lines, END].join("\n");
}

/** Replaces the generated block in an index note, or appends one if missing. */
export function withIndexList(content: string, list: string): string {
  const start = content.indexOf(BEGIN);
  const end = content.indexOf(END);
  if (start === -1 || end === -1) return `${content.trimEnd()}\n\n${list}\n`;
  return content.slice(0, start) + list + content.slice(end + END.length);
}

export function newIndexNote(folderName: string, list: string): string {
  return `---\ntype: index\n---\n# ${folderName}\n\n${list}\n`;
}

/** True when the user wrote something of their own in the index besides the header and list. */
export function hasOwnText(content: string): boolean {
  const start = content.indexOf(BEGIN);
  const end = content.indexOf(END);
  const outside =
    start === -1 ? content : content.slice(0, start) + content.slice(end + END.length);
  return outside
    .replace(/^---[\s\S]*?---/, "")
    .split("\n")
    .some((line) => line.trim() !== "" && !line.startsWith("# "));
}
