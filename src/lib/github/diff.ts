/** A diff, ready to draw: files, each with its lines. */
export interface DiffLine {
  kind: "add" | "del" | "same" | "hunk";
  text: string;
  /** Line numbers before and after. */
  old?: number;
  new?: number;
}

export interface DiffFile {
  name: string;
  from?: string;
  added: number;
  removed: number;
  lines: DiffLine[];
  /** Why there are no lines, when there are none. */
  note?: string;
}

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/;

/** One file's hunks ("@@ -1,2 +1,3 @@" and the lines after it). */
export function parsePatch(patch: string): DiffLine[] {
  const lines: DiffLine[] = [];
  let before = 0;
  let after = 0;
  for (const raw of patch.split("\n")) {
    const hunk = HUNK.exec(raw);
    if (hunk) {
      before = Number(hunk[1]);
      after = Number(hunk[3]);
      lines.push({ kind: "hunk", text: hunk[5] });
    } else if (!lines.length || raw.startsWith("\\")) {
      continue; // The header above the first hunk, or "No newline at end of file".
    } else if (raw.startsWith("+")) {
      lines.push({ kind: "add", text: raw.slice(1), new: after++ });
    } else if (raw.startsWith("-")) {
      lines.push({ kind: "del", text: raw.slice(1), old: before++ });
    } else {
      lines.push({ kind: "same", text: raw.slice(1), old: before++, new: after++ });
    }
  }
  // A patch ending in a newline is not one more unchanged line.
  const last = lines.at(-1);
  if (last?.kind === "same" && !last.text && patch.endsWith("\n")) lines.pop();
  return lines;
}

function file(name: string, patch: string, from?: string): DiffFile {
  const lines = parsePatch(patch);
  const count = (kind: DiffLine["kind"]) => lines.filter((l) => l.kind === kind).length;
  const note = lines.length
    ? undefined
    : /^(Binary files|GIT binary)/m.test(patch)
      ? "Not a text file"
      : from && from !== name
        ? "Only its name changed"
        : "Nothing to show";
  return { name, from, added: count("add"), removed: count("del"), lines, note };
}

/** What `git show` or `git diff` prints, for one or many files. */
export function parseDiff(text: string, name = ""): DiffFile[] {
  if (!text.trim()) return [];
  if (!/^diff --git /m.test(text)) return [file(name, text)];
  return text.split(/^(?=diff --git )/m).flatMap((part) => {
    if (!part.startsWith("diff --git ")) return [];
    const find = (pattern: RegExp) => pattern.exec(part)?.[1];
    const from = find(/^rename from (.*)$/m);
    const known =
      find(/^rename to (.*)$/m) ??
      find(/^\+\+\+ "?b\/(.*?)"?\t?$/m) ??
      find(/^--- "?a\/(.*?)"?\t?$/m) ??
      find(/^diff --git "?a\/.*?"? "?b\/(.*?)"?$/m);
    return [file(name || known || "", part, from)];
  });
}

/** The files of a commit or pull request, as GitHub sends them. */
export function webDiff(
  files: {
    filename: string;
    previous_filename?: string;
    additions: number;
    deletions: number;
    patch?: string;
  }[],
): DiffFile[] {
  return files.map((f) => ({
    ...file(f.filename, f.patch ?? "", f.previous_filename),
    added: f.additions,
    removed: f.deletions,
    note: f.patch
      ? undefined
      : f.additions + f.deletions
        ? "Too long to show here"
        : f.previous_filename
          ? "Only its name changed"
          : "Not a text file",
  }));
}
