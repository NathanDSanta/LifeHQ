import { noteTitle } from "../fs/path";
import type { Tab, TabKind } from "./panes";

export type PageKind = Exclude<TabKind, "note">;

/** Titles and icons of the app's own pages. */
export const PAGE_INFO: Record<PageKind, { title: string; icon: string }> = {
  dashboard: { title: "Dashboard", icon: "dashboard" },
  tasks: { title: "Tasks", icon: "tasks" },
  music: { title: "Music", icon: "music" },
  settings: { title: "Settings", icon: "settings" },
  graph: { title: "Graph", icon: "graph" },
};

export function tabLabel(tab: Tab): string {
  return tab.kind === "note" ? noteTitle(tab.path ?? "") : PAGE_INFO[tab.kind].title;
}

export function tabIcon(tab: Tab): string {
  if (tab.kind !== "note") return PAGE_INFO[tab.kind].icon;
  return tab.path?.startsWith("Diary/") ? "diary" : "file";
}
