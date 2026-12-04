import type { FileStore } from "../fs/types";
import { Vault } from "../vault/vault";
import { announceSettings } from "./settingsSync";
import { workspace } from "../workspace/workspace.svelte";
import { DEFAULT_SETTINGS, SETTINGS_PATH, parseSettings, type Settings } from "./settings";

/** Places the hub (and links) can send you to. Each one opens as a tab in the workspace. */
export type ViewId = "dashboard" | "diary" | "notes" | "tasks" | "music" | "settings";

/** App-wide state shared by the normal mode and the hub. */
class AppState {
  vault = $state<Vault | null>(null);
  settings = $state<Settings>({ ...DEFAULT_SETTINGS });
  /** Bumped after any write so views can reload. */
  revision = $state(0);
  private store: FileStore | null = null;

  async init(store: FileStore) {
    this.store = store;
    this.vault = new Vault(store);
    const saved = (await store.exists(SETTINGS_PATH)) ? await store.read(SETTINGS_PATH) : null;
    this.settings = parseSettings(saved);
    await workspace.init(store);
  }

  async updateSettings(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch };
    await this.store?.write(SETTINGS_PATH, JSON.stringify(this.settings, null, 2));
    announceSettings(this.settings);
  }

  changed() {
    this.revision++;
  }

  /** Opens a note in a tab (used by links, search and the hub). */
  open(path: string, line?: number) {
    workspace.openNote(path, line);
    this.settings.mode = "normal";
  }

  /** Opens one of the app's places as a tab. */
  go(view: ViewId) {
    if (view === "diary") void this.openDay(new Date());
    else if (view === "notes") this.updateSettings({ sidebarOpen: true, sidebarTab: "files" });
    else workspace.open({ kind: view });
  }

  /** Opens the diary note of a day, creating it from the template the first time. */
  async openDay(day: Date) {
    if (!this.vault) return;
    this.open(await this.vault.openDaily(day));
    this.changed();
  }

  get fileStore() {
    return this.store;
  }
}

export const app = new AppState();
