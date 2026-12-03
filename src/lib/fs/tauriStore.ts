import { invoke } from "@tauri-apps/api/core";
import type { Entry, FileStore } from "./types";

/** Talks to the Rust side, which keeps every path inside the chosen vault folder. */
export class TauriStore implements FileStore {
  list(dir: string): Promise<Entry[]> {
    return invoke("vault_list", { dir });
  }
  read(path: string): Promise<string> {
    return invoke("vault_read", { path });
  }
  write(path: string, content: string): Promise<void> {
    return invoke("vault_write", { path, content });
  }
  remove(path: string): Promise<void> {
    return invoke("vault_remove", { path });
  }
  exists(path: string): Promise<boolean> {
    return invoke("vault_exists", { path });
  }
}

export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}
