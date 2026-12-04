import type { FileStore } from "../../fs/types";

/** Pictures you import live in this vault folder, so they travel with your notes. */
export const GALLERY = "Gallery";
const IMAGE = /\.(png|jpe?g|gif|webp|avif|bmp)$/i;
const MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  bmp: "image/bmp",
};

export const isPicture = (path: string) => IMAGE.test(path);

/** Every picture in the gallery folder, newest name last. */
export async function listPictures(store: FileStore): Promise<string[]> {
  if (!(await store.exists(GALLERY))) return [];
  const entries = await store.list(GALLERY);
  return entries
    .filter((e) => !e.isDir && isPicture(e.name))
    .map((e) => e.path)
    .sort();
}

/** Copies picked files into the gallery, renaming any that would overwrite a picture. */
export async function importPictures(store: FileStore, files: Iterable<File>): Promise<string[]> {
  const added: string[] = [];
  for (const file of files) {
    if (!isPicture(file.name)) continue;
    const path = await freePath(store, `${GALLERY}/${safeName(file.name)}`);
    await store.writeBytes(path, new Uint8Array(await file.arrayBuffer()));
    added.push(path);
  }
  return added;
}

export function safeName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "picture.png";
}

async function freePath(store: FileStore, path: string): Promise<string> {
  if (!(await store.exists(path))) return path;
  const dot = path.lastIndexOf(".");
  for (let i = 2; ; i++) {
    const next = `${path.slice(0, dot)} (${i})${path.slice(dot)}`;
    if (!(await store.exists(next))) return next;
  }
}

const urls = new Map<string, string>();

/** A URL an <img> or a texture can load, read from the vault once and then cached. */
export async function pictureUrl(store: FileStore, path: string): Promise<string> {
  const hit = urls.get(path);
  if (hit) return hit;
  const bytes = await store.readBytes(path);
  const type = MIME[path.split(".").pop()!.toLowerCase()] ?? "image/png";
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  urls.set(path, url);
  return url;
}

/** Forgets a picture's cached URL, e.g. after it was removed. */
export function forgetPicture(path: string) {
  const url = urls.get(path);
  if (url) URL.revokeObjectURL(url);
  urls.delete(path);
}
