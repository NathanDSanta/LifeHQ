import { emit, listen } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { isTauri } from "../fs/tauriStore";
import type { FileStore } from "../fs/types";

/**
 * Each LifeHQ window has its own copy of the notes in memory. When one window writes a
 * note (a task ticked on a popped-out dashboard), the others reload theirs, so the open
 * editor and the widgets show it straight away.
 *
 * Files under .lifehq/ have their own messages (settings, dashboards), so they are left out.
 */
const EVENT = "lifehq://window-wrote";

interface Wrote {
  from: string;
  paths: string[];
}

const label = () => getCurrentWebviewWindow().label;

/** Wraps the vault's store so its writes are announced to the other windows. */
export function announcingStore(store: FileStore): FileStore {
  let pending = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const note = (...paths: string[]) => {
    for (const path of paths) if (!path.startsWith(".lifehq/")) pending.add(path);
    if (!pending.size || timer) return;
    timer = setTimeout(() => {
      const paths = [...pending];
      pending = new Set();
      timer = undefined;
      emit(EVENT, { from: label(), paths } satisfies Wrote).catch(() => {});
    }, 250);
  };
  return {
    list: (dir) => store.list(dir),
    read: (path) => store.read(path),
    exists: (path) => store.exists(path),
    times: () => store.times(),
    readBytes: (path) => store.readBytes(path),
    mkdir: (path) => store.mkdir(path),
    write: (path, content) => store.write(path, content).then(() => note(path)),
    writeBytes: (path, bytes) => store.writeBytes(path, bytes).then(() => note(path)),
    remove: (path) => store.remove(path).then(() => note(path)),
    rename: (from, to) => store.rename(from, to).then(() => note(from, to)),
  };
}

/** Runs `handler` when another window wrote notes. */
export async function onOtherWindowWrote(handler: (paths: string[]) => void): Promise<() => void> {
  if (!isTauri()) return () => {};
  const me = label();
  return listen<Wrote>(EVENT, ({ payload }) => {
    if (payload.from !== me) handler(payload.paths);
  });
}
