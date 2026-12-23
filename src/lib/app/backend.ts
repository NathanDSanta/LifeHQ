import { MemoryStore } from "../fs/memoryStore";
import { TauriStore, isTauri } from "../fs/tauriStore";
import type { FileStore } from "../fs/types";
import { welcomeNotes } from "./demo";
import { announcingStore } from "./windowWrites";

/**
 * Desktop app: the vault on disk, exactly as it is, empty the first time.
 * Browser preview: notes in memory, with some to look at.
 */
export async function createStore(): Promise<FileStore> {
  if (isTauri()) return announcingStore(new TauriStore());
  const store = new MemoryStore();
  for (const [path, content] of Object.entries(welcomeNotes(new Date())))
    await store.write(path, content);
  return store;
}
