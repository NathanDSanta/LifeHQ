import { noteTitle } from "../fs/path";
import { boards } from "../dashboard/boardStore.svelte";
import type { Tab, TabKind } from "./panes";

export type PageKind = Exclude<TabKind, "note">;

/** Titles and icons of the app's own pages. */
export const PAGE_INFO: Record<PageKind, { title: string; icon: string }> = {
  dashboard: { title: "Dashboard", icon: "dashboard" },
  tasks: { title: "Tasks", icon: "tasks" },
  music: { title: "Music", icon: "music" },
  graph: { title: "Graph", icon: "graph" },
  map: { title: "Map", icon: "map" },
  planner: { title: "Timetable", icon: "calendar" },
  hobbies: { title: "Hobbies", icon: "sparkle" },
  project: { title: "Board", icon: "board" },
};

export function tabLabel(tab: Tab): string {
  if (tab.kind === "note") return noteTitle(tab.path ?? "");
  if (tab.kind === "project") return `${noteTitle(tab.path ?? "")} board`;
  // A dashboard tab is named after the design it shows.
  if (tab.kind === "dashboard" && boards.list.length) return boards.get(tab.board).name;
  return PAGE_INFO[tab.kind].title;
}

export function tabIcon(tab: Tab): string {
  if (tab.kind !== "note") return PAGE_INFO[tab.kind].icon;
  return tab.path?.startsWith("Diary/") ? "diary" : "file";
}
