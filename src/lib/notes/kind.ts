import { pictureFolder as placePictures } from "../places/places";
import { pictureFolder as repoPictures } from "../projects/repoNotes";
import { parseNote } from "../vault/frontmatter";
import { diaryDay } from "../vault/tasks";
import { photoFolder } from "./contact";
import { unquote } from "./fields";

export type NoteKind =
  "day" | "person" | "place" | "project" | "board" | "repo" | "hobbies" | "note";

const KINDS: Record<string, NoteKind> = {
  person: "person",
  contact: "person",
  place: "place",
  project: "project",
  board: "board",
  repo: "repo",
  hobbies: "hobbies",
};

/** What a note is about, from its place in the diary or its `type:`. */
export function noteKind(path: string, content: string): NoteKind {
  if (diaryDay(path)) return "day";
  return KINDS[unquote(parseNote(content).fields.type ?? "").toLowerCase()] ?? "note";
}

/** Where a note keeps its pictures, and the field that names its main one. */
export interface Pictures {
  folder: string;
  field: "photo" | "picture" | "banner";
  current: string | null;
  useLabel: string;
}

export function notePictures(path: string, content: string): Pictures | null {
  const { fields } = parseNote(content);
  const make = (folder: string, field: Pictures["field"], useLabel: string): Pictures => ({
    folder,
    field,
    useLabel,
    current: unquote(fields[field] ?? "") || null,
  });
  const kind = noteKind(path, content);
  if (kind === "person") return make(photoFolder(path), "photo", "Use as their picture");
  if (kind === "place") return make(placePictures(path), "picture", "Use as its picture");
  const repo = unquote(fields.repo ?? "");
  if ((kind === "project" || kind === "repo") && repo)
    return make(repoPictures(repo), "banner", "Use as the cover");
  return null;
}
