import { MemoryStore } from "../fs/memoryStore";
import { TauriStore, isTauri } from "../fs/tauriStore";
import type { FileStore } from "../fs/types";
import { welcomeNotes } from "./demo";
import { announcingStore } from "./windowWrites";

/** Desktop app: the real vault on disk. Browser preview: an in-memory demo vault. */
export async function createStore(): Promise<FileStore> {
  const store: FileStore = isTauri() ? announcingStore(new TauriStore()) : new MemoryStore();
  if ((await store.list("")).length === 0) await seed(store);
  return store;
}

async function seed(store: FileStore) {
  for (const [path, content] of Object.entries(welcomeNotes(new Date()))) {
    await store.write(path, content);
  }
}
