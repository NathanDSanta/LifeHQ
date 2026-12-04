import type { FileStore } from "../fs/types";
import { Vault } from "../vault/vault";
import { announceSettings } from "./settingsSync";
import { DEFAULT_SETTINGS, SETTINGS_PATH, parseSettings, type Settings } from "./settings";

export type ViewId = "dashboard" | "diary" | "notes" | "tasks" | "music" | "settings";

/** App-wide state shared by the normal mode and the hub. */
class AppState {
  vault = $state<Vault | null>(null);
  view = $state<ViewId>("dashboard");
  openNote = $state<string | null>(null);
  settings = $state<Settings>({ ...DEFAULT_SETTINGS });
  /** Bumped after any write so views can reload. */
  revision = $state(0);
  private store: FileStore | null = null;

  async init(store: FileStore) {
    this.store = store;
    this.vault = new Vault(store);
    const saved = (await store.exists(SETTINGS_PATH)) ? await store.read(SETTINGS_PATH) : null;
    this.settings = parseSettings(saved);
  }

  async updateSettings(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch };
    await this.store?.write(SETTINGS_PATH, JSON.stringify(this.settings, null, 2));
    announceSettings(this.settings);
  }

  changed() {
    this.revision++;
  }

  /** Shows a note in the Notes view (used by links, search and the hub). */
  open(path: string) {
    this.openNote = path;
    this.view = path.startsWith("Diary/") ? "diary" : "notes";
    this.settings.mode = "normal";
  }

  go(view: ViewId) {
    this.view = view;
  }

  get fileStore() {
    return this.store;
  }
}

export const app = new AppState();
