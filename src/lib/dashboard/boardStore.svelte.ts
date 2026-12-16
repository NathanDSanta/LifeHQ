import { emit, listen } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { app } from "../app/state.svelte";
import { isTauri } from "../fs/tauriStore";
import {
  addBoard,
  findBoard,
  moveBoard,
  nextName,
  parseBoards,
  removeBoard,
  renameBoard,
  serializeBoards,
  setLayout,
  type Board,
} from "./boards";
import type { Layout } from "./grid";
import { LAYOUT_PATH, loadLayout } from "./layoutStore";

export const BOARDS_PATH = ".lifehq/dashboards.json";
const CHANGED = "lifehq://boards-changed";

/**
 * The dashboard designs, shared by every LifeHQ window: when one window changes a
 * board, the others (a popped-out dashboard, say) reload it straight away.
 */
class BoardStore {
  list = $state<Board[]>([]);
  private label = isTauri() ? getCurrentWebviewWindow().label : "browser";

  async load() {
    const store = app.fileStore;
    if (!store) return;
    const saved = (await store.exists(BOARDS_PATH)) ? await store.read(BOARDS_PATH) : null;
    const legacy = !saved && (await store.exists(LAYOUT_PATH)) ? await loadLayout(store) : null;
    this.list = parseBoards(saved, legacy);
    if (legacy) {
      // The old single dashboard is now the "Home" board.
      await store.write(BOARDS_PATH, serializeBoards(this.list));
      await store.remove(LAYOUT_PATH);
    }
  }

  /** Reloads whenever another window saves. */
  async watch() {
    if (!isTauri()) return;
    await listen<string>(CHANGED, (event) => {
      if (event.payload !== this.label) void this.load();
    });
  }

  get(id?: string | null): Board {
    return findBoard(this.list, id);
  }

  async create(name = nextName(this.list), from?: Layout): Promise<string> {
    const next = addBoard(this.list, name, from);
    await this.save(next);
    return next[next.length - 1].id;
  }

  rename(id: string, name: string) {
    return this.save(renameBoard(this.list, id, name));
  }

  remove(id: string) {
    return this.save(removeBoard(this.list, id));
  }

  move(id: string, step: -1 | 1) {
    return this.save(moveBoard(this.list, id, step));
  }

  setLayout(id: string, layout: Layout) {
    return this.save(setLayout(this.list, id, layout));
  }

  private async save(next: Board[]) {
    this.list = next;
    await app.fileStore?.write(BOARDS_PATH, serializeBoards(next));
    if (isTauri()) await emit(CHANGED, this.label);
  }
}

export const boards = new BoardStore();
