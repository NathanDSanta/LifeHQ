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
  rename(from: string, to: string): Promise<void> {
    return invoke("vault_rename", { from, to });
  }
  mkdir(path: string): Promise<void> {
    return invoke("vault_mkdir", { path });
  }
  times(): Promise<Record<string, number>> {
    return invoke("vault_times");
  }
  async readBytes(path: string): Promise<Uint8Array> {
    return new Uint8Array(await invoke<ArrayBuffer>("vault_read_bytes", { path }));
  }
  writeBytes(path: string, bytes: Uint8Array): Promise<void> {
    // Sent as the raw request body, so large models are not turned into JSON.
    return invoke("vault_write_bytes", bytes, {
      headers: { "x-vault-path": encodeURIComponent(path) },
    });
  }
}

export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}
