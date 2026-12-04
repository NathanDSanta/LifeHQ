import { noteTitle, parentOf } from "../fs/path";
import { parseNote } from "../vault/frontmatter";
import { diaryDay } from "../vault/tasks";

/**
 * What a note's banner shows, inspired by the Journals plugin for daily notes and by
 * Obsidian banners for the rest. Set `banner:` (an image URL or vault path) and
 * `banner_icon:` (an emoji) in a note's frontmatter to dress it up.
 */
export interface BannerInfo {
  title: string;
  /** The note's own `banner_icon:`, usually an emoji. */
  icon: string;
  /** An SVG icon name for the note's type, used when it has no icon of its own. */
  typeIcon: string | null;
  image: string | null;
  type: string | null;
  crumbs: string[];
  day: DayInfo | null;
}

export interface DayInfo {
  date: Date;
  weekday: string;
  dayNumber: number;
  monthYear: string;
  week: number;
  dayOfYear: number;
  isToday: boolean;
}

export function bannerInfo(path: string, content: string, now = new Date()): BannerInfo {
  const { fields } = parseNote(content);
  const iso = diaryDay(path);
  const day = iso ? dayInfo(iso, now) : null;
  return {
    title: day ? day.weekday : noteTitle(path),
    icon: unquote(fields.banner_icon ?? fields.icon ?? ""),
    typeIcon: day ? null : typeIcon(fields.type),
    image: unquote(fields.banner ?? "") || null,
    type: fields.type ? unquote(fields.type) : null,
    crumbs: parentOf(path).split("/").filter(Boolean),
    day,
  };
}

/** Whether to draw a banner for this note under the banners setting. */
export function wantsBanner(setting: "all" | "daily" | "off", path: string, content: string) {
  if (setting === "off") return false;
  if (setting === "all" || diaryDay(path)) return true;
  return Boolean(parseNote(content).fields.banner);
}

export function dayInfo(iso: string, now = new Date()): DayInfo {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return {
    date,
    weekday: date.toLocaleDateString(undefined, { weekday: "long" }),
    dayNumber: d,
    monthYear: date.toLocaleDateString(undefined, { month: "long", year: "numeric" }),
    week: isoWeek(date),
    dayOfYear: Math.round((date.getTime() - new Date(y, 0, 1).getTime()) / 86_400_000) + 1,
    isToday: date.toDateString() === now.toDateString(),
  };
}

/** ISO-8601 week number (weeks start Monday; week 1 holds the first Thursday). */
export function isoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

/** Sets or clears one frontmatter field, adding a frontmatter block if the note has none. */
export function setField(content: string, key: string, value: string | null): string {
  const hasHeader = content.startsWith("---\n");
  if (!hasHeader && value === null) return content;
  if (!hasHeader) return `---\n${key}: ${value}\n---\n${content}`;
  const lines = content.split("\n");
  const end = lines.indexOf("---", 1);
  const at = lines.slice(1, end).findIndex((l) => l.startsWith(`${key}:`));
  if (value === null) {
    if (at !== -1) lines.splice(at + 1, 1);
  } else if (at !== -1) lines[at + 1] = `${key}: ${value}`;
  else lines.splice(end, 0, `${key}: ${value}`);
  return lines.join("\n");
}

/** Icon names (see ui/Icon.svelte) for the note types LifeHQ knows. */
const TYPE_ICONS: Record<string, string> = {
  person: "person",
  project: "flag",
  index: "index",
  book: "book",
  place: "pin",
};

function typeIcon(type?: string): string | null {
  return (type && TYPE_ICONS[unquote(type)]) || null;
}

function unquote(value: string): string {
  return value.replace(/^["']|["']$/g, "").trim();
}
