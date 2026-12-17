import { setField } from "../notes/banner";
import { parseNote } from "../vault/frontmatter";

/**
 * A note per GitHub repository (in GitHub/ by default), its frontmatter kept up to date
 * with the repository's main details. What you write under it is yours: LifeHQ only ever
 * changes the fields it owns.
 */
export interface RepoInfo {
  full_name: string;
  name: string;
  description: string;
  url: string;
  homepage: string;
  language: string;
  stars: number;
  forks: number;
  open_issues: number;
  private: boolean;
  archived: boolean;
  default_branch: string;
  pushed_at: string;
  topics: string[];
}

export interface ReleaseInfo {
  tag: string;
  name: string;
  published_at: string;
  url: string;
}

/** The fields LifeHQ writes, in order. */
export function repoFields(repo: RepoInfo, release: ReleaseInfo | null): [string, string][] {
  return [
    ["type", "repo"],
    ["repo", repo.full_name],
    ["url", repo.url],
    ["description", oneLine(repo.description)],
    ["language", repo.language],
    ["stars", String(repo.stars)],
    ["forks", String(repo.forks)],
    ["open", String(repo.open_issues)],
    ["visibility", repo.archived ? "archived" : repo.private ? "private" : "public"],
    ["branch", repo.default_branch],
    ["release", release ? release.tag : ""],
    ["pushed", repo.pushed_at.slice(0, 10)],
    ["topics", repo.topics.join(", ")],
    ["homepage", repo.homepage],
  ];
}

/** The note's text with the repository's current details (a new note when `content` is null). */
export function repoNote(
  content: string | null,
  repo: RepoInfo,
  release: ReleaseInfo | null,
): string {
  let text = content ?? `---\ntype: repo\n---\n`;
  for (const [key, value] of repoFields(repo, release)) {
    const now = parseNote(text).fields[key] ?? "";
    if (now !== value) text = setField(text, key, value || null);
  }
  return text;
}

/**
 * Each repository's note: the one already saying `repo: owner/name` wherever it was moved
 * to, or a new one in the folder, named after the repository. When a note with that name
 * exists already (the project, often), the new one is "<name> repo"; with the owner when two
 * repositories share a name.
 */
export function repoPaths(
  repos: RepoInfo[],
  folder: string,
  notes: { path: string; content: string }[] = [],
): Map<string, string> {
  const found = new Map<string, string>();
  for (const note of notes) {
    const fields = parseNote(note.content).fields;
    const repo = clean(fields.repo ?? "").toLowerCase();
    if (clean(fields.type ?? "").toLowerCase() === "repo" && repo && !found.has(repo))
      found.set(repo, note.path);
  }
  const titles = new Set(notes.map((n) => title(n.path)));
  const names = new Map<string, number>();
  for (const r of repos)
    names.set(r.name.toLowerCase(), (names.get(r.name.toLowerCase()) ?? 0) + 1);
  return new Map(
    repos.map((r) => {
      const known = found.get(r.full_name.toLowerCase());
      if (known) return [r.full_name, known];
      let file = names.get(r.name.toLowerCase())! > 1 ? r.full_name.replace("/", "-") : r.name;
      if (titles.has(file.toLowerCase())) file = `${file} repo`;
      return [r.full_name, `${folder}/${file}.md`];
    }),
  );
}

function title(path: string): string {
  return (path.split("/").pop() ?? path).replace(/\.md$/i, "").toLowerCase();
}

function clean(value: string): string {
  return value.replace(/^["']|["']$/g, "").trim();
}

/** Where a repository's pull request pictures are saved. */
export function pictureFolder(repo: string): string {
  return `Attachments/GitHub/${repo.split("/")[1] ?? repo}`;
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
