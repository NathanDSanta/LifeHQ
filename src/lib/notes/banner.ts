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
  icon: string;
  image: string | null;
  type: string | null;
  crumbs: string[];
  /** Hue for the gradient when there is no image, stable for each note. */
  hue: number;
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
    icon: unquote(fields.banner_icon ?? fields.icon ?? "") || (day ? "" : defaultIcon(fields.type)),
    image: unquote(fields.banner ?? "") || null,
    type: fields.type ? unquote(fields.type) : null,
    crumbs: parentOf(path).split("/").filter(Boolean),
    hue: hashHue(path),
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

const TYPE_ICONS: Record<string, string> = {
  person: "👤",
  project: "🚀",
  index: "🗂️",
  book: "📚",
  place: "📍",
};

function defaultIcon(type?: string): string {
  return (type && TYPE_ICONS[unquote(type)]) || "";
}

function unquote(value: string): string {
  return value.replace(/^["']|["']$/g, "").trim();
}

function hashHue(text: string): number {
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(hash) % 360;
}
