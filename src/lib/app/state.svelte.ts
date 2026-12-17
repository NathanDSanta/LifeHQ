import { invoke } from "@tauri-apps/api/core";
import { ui } from "./ui.svelte";
import { baseName } from "../fs/path";
import { isTauri } from "../fs/tauriStore";
import type { FileStore } from "../fs/types";
import { Vault } from "../vault/vault";
import { announceSettings } from "./settingsSync";
import { workspace } from "../workspace/workspace.svelte";
import { DEFAULT_SETTINGS, SETTINGS_PATH, parseSettings, type Settings } from "./settings";

/** Places the hub (and links) can send you to. Each one opens as a tab in the workspace. */
export type ViewId =
  | "dashboard"
  | "diary"
  | "notes"
  | "tasks"
  | "music"
  | "settings"
  | "graph"
  | "map"
  | "planner"
  | "hobbies";

/** App-wide state shared by the normal mode and the hub. */
class AppState {
  vault = $state<Vault | null>(null);
  settings = $state<Settings>({ ...DEFAULT_SETTINGS });
  /** Bumped after any write so views can reload. */
  revision = $state(0);
  /** Where the vault lives on disk ("" in the browser preview). */
  rootPath = $state("");
  /**
   * Set in a popped-out dashboard window: it has no tabs, so opening a note or a page
   * is handed to the main window (see dashboard/remote.ts).
   */
  forward:
    | ((
        request: { kind: "note"; path: string; line?: number } | { kind: "view"; view: ViewId },
      ) => void)
    | null = null;
  private store: FileStore | null = null;

  async init(store: FileStore) {
    this.store = store;
    if (isTauri()) this.rootPath = await invoke<string>("vault_root");
    this.vault = new Vault(store);
    const saved = (await store.exists(SETTINGS_PATH)) ? await store.read(SETTINGS_PATH) : null;
    this.settings = parseSettings(saved);
    await workspace.init(store);
  }

  /** Reads settings again, e.g. after sync brought another device's changes. */
  async reloadSettings() {
    if (!this.store || !(await this.store.exists(SETTINGS_PATH))) return;
    this.settings = parseSettings(await this.store.read(SETTINGS_PATH));
    announceSettings(this.settings);
  }

  async updateSettings(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch };
    await this.store?.write(SETTINGS_PATH, JSON.stringify(this.settings, null, 2));
    announceSettings(this.settings);
  }

  changed() {
    this.revision++;
  }

  /** The vault's name: the one you gave it, or its folder's. */
  get vaultName(): string {
    const folder = baseName(this.rootPath.replace(/[\\/]+$/, "").replace(/\\/g, "/"));
    return this.settings.vaultName.trim() || folder || "Demo vault";
  }

  /** Opens a note in a tab (used by links, search and the hub). */
  open(path: string, line?: number) {
    if (this.forward) return this.forward({ kind: "note", path, line });
    workspace.openNote(path, line);
    this.settings.mode = "normal";
  }

  /** Opens one of the app's places: most as a tab; settings over everything. */
  go(view: ViewId) {
    if (this.forward && view !== "diary") return this.forward({ kind: "view", view });
    if (view === "settings") ui.openSettings();
    else if (view === "diary") void this.openDay(new Date());
    else if (view === "notes") this.updateSettings({ sidebarOpen: true });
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
