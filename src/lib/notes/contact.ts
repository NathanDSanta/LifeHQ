import { noteTitle } from "../fs/path";
import { parseNote } from "../vault/frontmatter";

/** The general information a contact note shows on the left of its card. */
export const CONTACT_FIELDS = [
  { key: "name", label: "Name", placeholder: "Full name" },
  { key: "birthday", label: "Birthday", placeholder: "YYYY-MM-DD" },
  { key: "instagram", label: "Instagram", placeholder: "@handle" },
  { key: "phone", label: "Phone", placeholder: "+34 600 000 000" },
] as const;

export type ContactKey = (typeof CONTACT_FIELDS)[number]["key"];

export const RELATIONSHIP_MAX = 10;
const IMAGE = /\.(png|jpe?g|gif|webp|avif|bmp)$/i;

export interface Contact {
  name: string;
  birthday: string;
  instagram: string;
  phone: string;
  relationship: number;
  photo: string | null;
}

/** Contact notes are the ones with `type: person` (or `type: contact`). */
export function isContact(content: string): boolean {
  const type = clean(parseNote(content).fields.type ?? "");
  return type === "person" || type === "contact";
}

export function readContact(path: string, content: string): Contact {
  const { fields } = parseNote(content);
  return {
    name: clean(fields.name ?? "") || noteTitle(path),
    birthday: clean(fields.birthday ?? ""),
    instagram: clean(fields.instagram ?? ""),
    phone: clean(fields.phone ?? ""),
    relationship: clampLevel(Number(clean(fields.relationship ?? "")) || 0),
    photo: clean(fields.photo ?? "") || null,
  };
}

export function clampLevel(value: number): number {
  return Math.min(RELATIONSHIP_MAX, Math.max(0, Math.round(value)));
}

/** Where a contact's pictures live: one folder per person, so the gallery is just that folder. */
export function photoFolder(path: string): string {
  return `Attachments/People/${noteTitle(path)}`;
}

/** A sortable, readable file name for a new picture: "2026-12-04 153012.jpg". */
export function photoName(date: Date, originalName: string): string {
  const ext = /\.([a-z0-9]+)$/i.exec(originalName)?.[1]?.toLowerCase() ?? "jpg";
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `${day} ${time}.${ext}`;
}

/** The pictures in a contact's folder, newest first. */
export function galleryOrder(paths: string[]): string[] {
  return paths.filter((p) => IMAGE.test(p)).sort((a, b) => b.localeCompare(a));
}

/** The day a picture was added, read back from its name. */
export function photoDate(path: string): string {
  return /(\d{4}-\d{2}-\d{2})[^/]*$/.exec(path)?.[1] ?? "";
}

/** A new contact note. The stories go under the card, one `##` heading per story. */
export function contactTemplate(name: string): string {
  const fields = ["type: person", `name: ${name}`, "birthday:", "instagram:", "phone:"];
  return `---\n${fields.join("\n")}\nrelationship: 5\n---\n## How we met\n\n`;
}

/** Their Instagram profile, from a handle ("@ana.ruiz") or a full link. */
export function instagramUrl(handle: string): string | null {
  const value = handle.trim();
  if (/^https?:\/\//.test(value)) return value;
  const name = value.replace(/^@/, "");
  return /^[\w.]+$/.test(name) ? `https://www.instagram.com/${name}/` : null;
}

function clean(value: string): string {
  return value.replace(/^["']|["']$/g, "").trim();
}
