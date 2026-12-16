import { app } from "../app/state.svelte";
import { noteIndex } from "../app/noteIndex.svelte";
import { saveAll } from "../editor/editors";
import { joinPath } from "../fs/path";
import { galleryOrder, photoFolder, photoName } from "./contact";
import { setField } from "./banner";

/** Writes one field of a note's frontmatter, after saving anything still being typed. */
export async function saveField(path: string, key: string, value: string) {
  if (!app.vault) return;
  await saveAll();
  const content = await app.vault.read(path);
  const next = setField(content, key, value.trim() ? value.trim() : null);
  if (next === content) return;
  await app.vault.save(path, next);
  await noteIndex.reload();
}

/**
 * Keeps a new picture in the note's picture folder and makes it the note's picture
 * (a contact's photo, a place's picture).
 */
export async function addPhoto(
  path: string,
  file: File,
  folder = photoFolder(path),
  field = "photo",
) {
  const store = app.fileStore;
  if (!store) return;
  const target = joinPath(folder, photoName(new Date(), file.name));
  await store.writeBytes(target, new Uint8Array(await file.arrayBuffer()));
  await saveField(path, field, target);
}

/** Every picture ever added to this note's folder, newest first. */
export async function listPhotos(path: string, folder = photoFolder(path)): Promise<string[]> {
  const store = app.fileStore;
  if (!store) return [];
  const entries = await store.list(folder).catch(() => []);
  return galleryOrder(entries.filter((e) => !e.isDir).map((e) => e.path));
}
