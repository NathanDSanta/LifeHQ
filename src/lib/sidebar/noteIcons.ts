import { NOTE_ICONS } from "../ui/icons/catalog";
import { isIndexFile } from "../vault/folderIndex";
import { diaryDay } from "../vault/tasks";

/** Where your own icon choices are kept, by vault path, so notes and folders stay plain files. */
export const ICONS_PATH = ".lifehq/icons.json";

/** Folder names LifeHQ recognises, matched on the lower-cased name. */
const FOLDER_ICONS: [RegExp, string][] = [
  [/diary|journal|daily/, "notebook-pen"],
  [/people|contacts|friends|family/, "users"],
  [/project/, "rocket"],
  [/attachment|files|assets|media/, "paperclip"],
  [/book|reading|library/, "library"],
  [/recipe|food|cook/, "chef-hat"],
  [/travel|trip/, "plane"],
  [/idea|inbox/, "lightbulb"],
  [/work|job/, "briefcase"],
  [/music|song/, "music"],
  [/health|fitness|gym|sport/, "heart-pulse"],
  [/money|finance|budget/, "wallet"],
  [/school|study|uni|class/, "graduation-cap"],
  [/archive|old/, "archive"],
  [/template/, "sparkles"],
];

const TYPE_ICONS: Record<string, string> = {
  person: "user-round",
  contact: "user-round",
  project: "rocket",
  board: "kanban",
  repo: "git-branch",
  book: "book-open",
  place: "map-pin",
  index: "list",
};

/** The icon a folder gets until you pick one. */
export function defaultFolderIcon(name: string): string {
  const lower = name.toLowerCase();
  return FOLDER_ICONS.find(([test]) => test.test(lower))?.[1] ?? "folder";
}

/** The icon a note gets until you pick one: from its kind, then its folder. */
export function defaultNoteIcon(path: string, type?: string): string {
  if (isIndexFile(path)) return "list";
  if (diaryDay(path)) return "calendar-days";
  if (type && TYPE_ICONS[type]) return TYPE_ICONS[type];
  return "file-text";
}

/** Reads the saved choices, ignoring names that are not in the icon set. */
export function parseIcons(json: string | null): Record<string, string> {
  try {
    const saved = JSON.parse(json ?? "{}") as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [path, name] of Object.entries(saved)) {
      if (typeof name === "string" && name in NOTE_ICONS) out[path] = name;
    }
    return out;
  } catch {
    return {};
  }
}

/** The picker's search: matches any part of the name, spaces or dashes alike. */
export function filterIcons(names: string[], query: string): string[] {
  const words = query
    .toLowerCase()
    .split(/[\s-]+/)
    .filter(Boolean);
  return names.filter((name) => words.every((w) => name.includes(w)));
}
