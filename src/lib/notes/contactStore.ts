import { app } from "../app/state.svelte";
import { noteIndex } from "../app/noteIndex.svelte";
import { saveAll } from "../editor/editors";
import { joinPath } from "../fs/path";
import { diaryDay } from "../vault/tasks";
import { galleryOrder, photoFolder, photoName } from "./contact";
import { setField } from "./fields";

/** Writes one field of a note's frontmatter, after saving anything still being typed. */
export async function saveField(path: string, key: string, value: string | string[]) {
  if (!app.vault) return;
  await saveAll();
  // A day nobody wrote in yet has no file.
  const day = !(await app.fileStore?.exists(path)) && diaryDay(path);
  if (day) await app.vault.openDaily(new Date(`${day}T12:00`));
  const content = await app.vault.read(path);
  const clean = typeof value === "string" ? value.trim() : value;
  const next = setField(content, key, clean.length ? clean : null);
  if (next === content) return;
  await app.vault.save(path, next);
  await noteIndex.reload();
  if (day) app.changed();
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
  const target = await addPicture(folder, file);
  if (target) await saveField(path, field, target);
}

/** Saves a picture in a gallery's folder, named after today. */
export async function addPicture(folder: string, file: File): Promise<string | undefined> {
  const store = app.fileStore;
  if (!store) return;
  const taken = new Set((await store.list(folder).catch(() => [])).map((e) => e.path));
  const name = photoName(new Date(), file.name);
  let target = joinPath(folder, name);
  // Several pictures in the same second: "… 103000-2.png".
  for (let n = 2; taken.has(target); n++)
    target = joinPath(folder, name.replace(/(\.[^.]+)$/, `-${n}$1`));
  await store.writeBytes(target, new Uint8Array(await file.arrayBuffer()));
  return target;
}

/** Every picture ever added to this note's folder, newest first. */
export async function listPhotos(path: string, folder = photoFolder(path)): Promise<string[]> {
  const store = app.fileStore;
  if (!store) return [];
  const entries = await store.list(folder).catch(() => []);
  return galleryOrder(entries.filter((e) => !e.isDir).map((e) => e.path));
}
