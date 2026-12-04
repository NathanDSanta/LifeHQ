import type { FileStore } from "../fs/types";
import { DEFAULT_LAYOUT, resizeGrid, type Layout } from "./grid";

export const LAYOUT_PATH = ".lifehq/dashboard.json";

export async function loadLayout(store: FileStore | null): Promise<Layout> {
  if (!store || !(await store.exists(LAYOUT_PATH))) return structuredClone(DEFAULT_LAYOUT);
  try {
    const saved = JSON.parse(await store.read(LAYOUT_PATH)) as Layout;
    return resizeGrid(saved, saved.cols, saved.rows); // repairs any broken placement
  } catch {
    return structuredClone(DEFAULT_LAYOUT);
  }
}

export function saveLayout(store: FileStore | null, layout: Layout): Promise<void> {
  return store?.write(LAYOUT_PATH, JSON.stringify(layout, null, 2)) ?? Promise.resolve();
}
