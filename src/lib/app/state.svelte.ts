import { invoke } from "@tauri-apps/api/core";
import { ui, type SheetId } from "./ui.svelte";
import { baseName } from "../fs/path";
import { isTauri } from "../fs/tauriStore";
import type { FileStore } from "../fs/types";
import { dailyPath } from "../vault/daily";
import { dayNames } from "../vault/dayNames.svelte";
import { Vault } from "../vault/vault";
import { announceSettings } from "./settingsSync";
import { workspace } from "../workspace/workspace.svelte";
import { DEFAULT_SETTINGS, SETTINGS_PATH, parseSettings, type Settings } from "./settings";

/** The app's places: pages, and the windows that open over them. */
export type ViewId =
  "today" | "tasks" | "planner" | "map" | "projects" | "github" | "dashboard" | SheetId | "music";

/** App-wide state: the vault, its settings, and opening notes and places. */
class AppState {
  vault = $state<Vault | null>(null);
  #settings = $state<Settings>({ ...DEFAULT_SETTINGS });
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

  get settings(): Settings {
    return this.#settings;
  }

  set settings(settings: Settings) {
    this.#settings = settings;
    dayNames.formats = settings.diaryNames;
  }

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
    return this.settings.vaultName.trim() || folder || "Notes";
  }

  /** Shows a note where you are (used by links, search and widgets). */
  open(path: string, line?: number) {
    if (this.forward) return this.forward({ kind: "note", path, line });
    ui.sheet = null;
    ui.asText = line === undefined ? null : path;
    workspace.openNote(path, line);
  }

  /** Goes to a page, or opens one of the windows over it. */
  go(view: ViewId) {
    if (this.forward) return this.forward({ kind: "view", view });
    if (view === "music") return void (ui.music = true);
    if (view === "settings" || view === "hobbies" || view === "graph" || view === "keys")
      return void (ui.sheet = view);
    ui.sheet = null;
    workspace.go({ kind: view });
  }

  /** Shows a day's diary. Its file is only made once something is written in it. */
  openDay(day: Date) {
    if (day.toDateString() === new Date().toDateString()) this.go("today");
    else this.open(dailyPath(day));
  }

  get fileStore() {
    return this.store;
  }
}

export const app = new AppState();
