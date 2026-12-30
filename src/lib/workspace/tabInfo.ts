import { noteTitle } from "../fs/path";
import { boards } from "../dashboard/boardStore.svelte";
import type { Tab, TabKind } from "./panes";

export type PageKind = Exclude<TabKind, "note">;

/** Titles and icons of the app's own pages. */
export const PAGE_INFO: Record<PageKind, { title: string; icon: string }> = {
  today: { title: "Today", icon: "sun" },
  tasks: { title: "Tasks", icon: "square-check" },
  planner: { title: "Calendar", icon: "calendar-days" },
  map: { title: "Map", icon: "map" },
  projects: { title: "Projects", icon: "kanban" },
  project: { title: "Board", icon: "kanban" },
  github: { title: "GitHub", icon: "git-branch" },
  dashboard: { title: "Dashboard", icon: "layout-dashboard" },
};

/** The pages in the sidebar, in order. */
export const PAGES = [
  "dashboard",
  "today",
  "tasks",
  "planner",
  "map",
  "projects",
  "github",
] as const;

export function tabLabel(tab: Tab): string {
  if (tab.kind === "note") return noteTitle(tab.path ?? "");
  if (tab.kind === "project") return `${noteTitle(tab.path ?? "")} board`;
  if (tab.kind === "github" && tab.repo) return tab.repo.split("/")[1];
  // A dashboard tab is named after the design it shows.
  if (tab.kind === "dashboard" && boards.list.length) return boards.get(tab.board).name;
  return PAGE_INFO[tab.kind].title;
}
