/** Joins vault path parts with "/" and drops empty parts. */
export function joinPath(...parts: string[]): string {
  return parts
    .flatMap((p) => p.split("/"))
    .filter((p) => p !== "" && p !== ".")
    .join("/");
}

export function parentOf(path: string): string {
  const i = path.lastIndexOf("/");
  return i === -1 ? "" : path.slice(0, i);
}

export function baseName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** File name without its ".md" extension. */
export function noteTitle(path: string): string {
  return baseName(path).replace(/\.md$/i, "");
}
