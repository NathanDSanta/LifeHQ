import { invoke } from "@tauri-apps/api/core";
import { app } from "../app/state.svelte";
import { noteIndex } from "../app/noteIndex.svelte";
import { joinPath } from "../fs/path";
import { isTauri } from "../fs/tauriStore";
import { photoFolder, readContact } from "./contact";
import { saveField } from "./contactStore";
import { isoDate } from "../vault/daily";

/** When each person's picture was last asked for. Per computer. */
const ASKED = ".lifehq/instagram.json";
const WEEK = 7 * 86_400_000;

/** A picture LifeHQ got from Instagram; any other is yours, and stays. */
export function fromInstagram(photo: string | null): boolean {
  return !!photo && / instagram\.(jpg|png|webp)$/.test(photo);
}

/** Whether to ask Instagram when a person's note opens: at most once a week each. */
export function wantsPicture(
  person: { instagram: string; photo: string | null },
  asked: string | undefined,
  now: number,
): boolean {
  if (!person.instagram || (person.photo && !fromInstagram(person.photo))) return false;
  return !asked || now - Date.parse(asked) > WEEK;
}

async function readAsked(): Promise<Record<string, string>> {
  try {
    return JSON.parse((await app.fileStore?.read(ASKED)) ?? "{}");
  } catch {
    return {};
  }
}

/** On opening a person's note: their Instagram picture, if they have no other. */
export async function refreshPicture(path: string, content: string) {
  if (!isTauri()) return;
  const person = readContact(path, content);
  const asked = await readAsked();
  if (!wantsPicture(person, asked[person.instagram], Date.now())) return;
  // Written first, so a refusal isn't asked for again on every visit.
  asked[person.instagram] = new Date().toISOString();
  await app.fileStore?.write(ASKED, JSON.stringify(asked));
  // Opening a note is no time to complain: "Get it from Instagram" says what went wrong.
  await getPicture(path, person.instagram).catch(() => {});
}

/** Gets the picture now and makes it theirs. Throws Instagram's refusal. */
export async function getPicture(path: string, instagram: string) {
  const store = app.fileStore;
  const handle = instagram
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//, "")
    .replace(/[/?].*$/, "");
  if (!store) return;
  const picture = await invoke<{ extension: string; data: string }>("instagram_picture", {
    handle,
  });
  const bytes = Uint8Array.from(atob(picture.data), (c) => c.charCodeAt(0));
  const content = noteIndex.notes.find((n) => n.path === path)?.content ?? "";
  const now = readContact(path, content).photo;
  if (now && fromInstagram(now) && (await store.exists(now))) {
    const kept = await store.readBytes(now);
    if (kept.length === bytes.length && kept.every((b, i) => b === bytes[i])) return;
  }
  const file = `${isoDate(new Date())} instagram.${picture.extension}`;
  const target = joinPath(photoFolder(path), file);
  await store.writeBytes(target, bytes);
  await saveField(path, "photo", target);
}
