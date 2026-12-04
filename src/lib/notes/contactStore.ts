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

/** Keeps a new picture in the contact's folder and makes it their photo. */
export async function addPhoto(path: string, file: File) {
  const store = app.fileStore;
  if (!store) return;
  const target = joinPath(photoFolder(path), photoName(new Date(), file.name));
  await store.writeBytes(target, new Uint8Array(await file.arrayBuffer()));
  await saveField(path, "photo", target);
}

/** Every picture ever added for this contact, newest first. */
export async function listPhotos(path: string): Promise<string[]> {
  const store = app.fileStore;
  if (!store) return [];
  const entries = await store.list(photoFolder(path)).catch(() => []);
  return galleryOrder(entries.filter((e) => !e.isDir).map((e) => e.path));
}
