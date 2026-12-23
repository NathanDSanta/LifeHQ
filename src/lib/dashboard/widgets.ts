import type { Component } from "svelte";
import ClockWidget from "./widgets/ClockWidget.svelte";
import TodayWidget from "./widgets/TodayWidget.svelte";
import TasksWidget from "./widgets/TasksWidget.svelte";
import CalendarWidget from "./widgets/CalendarWidget.svelte";
import MusicWidget from "./widgets/MusicWidget.svelte";
import NotesWidget from "./widgets/NotesWidget.svelte";
import QuickNoteWidget from "./widgets/QuickNoteWidget.svelte";
import GraphWidget from "./widgets/GraphWidget.svelte";

export interface WidgetType {
  kind: string;
  name: string;
  icon: string;
  component: Component;
  size: [number, number];
}

/** Every widget the dashboard can show. Add a new one here and it appears in "Add widget". */
export const WIDGETS: WidgetType[] = [
  { kind: "clock", name: "Clock", icon: "clock", component: ClockWidget, size: [2, 1] },
  {
    kind: "today",
    name: "Today's diary",
    icon: "notebook-pen",
    component: TodayWidget,
    size: [2, 2],
  },
  { kind: "tasks", name: "Tasks", icon: "square-check", component: TasksWidget, size: [2, 2] },
  {
    kind: "calendar",
    name: "Calendar",
    icon: "calendar-days",
    component: CalendarWidget,
    size: [2, 2],
  },
  { kind: "music", name: "Music", icon: "music", component: MusicWidget, size: [2, 2] },
  { kind: "recent", name: "Notes", icon: "file-text", component: NotesWidget, size: [2, 2] },
  {
    kind: "quicknote",
    name: "Quick note",
    icon: "pencil",
    component: QuickNoteWidget,
    size: [2, 1],
  },
  { kind: "graph", name: "Graph", icon: "waypoints", component: GraphWidget, size: [2, 2] },
];

export function widgetType(kind: string): WidgetType | undefined {
  return WIDGETS.find((w) => w.kind === kind);
}
