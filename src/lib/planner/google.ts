import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "../fs/tauriStore";
import type { Fixed } from "./schedule";

/**
 * Google Calendar, through the desktop app (src-tauri/src/google.rs). The browser preview
 * pretends to be connected, with a made-up uni timetable, so the planner can be tried.
 */
export interface GoogleStatus {
  hasClient: boolean;
  connected: boolean;
  /** This computer writes the plan to the LifeHQ calendar. */
  writes: boolean;
  calendarId: string;
}

export interface CalendarInfo {
  id: string;
  name: string;
  primary: boolean;
  lifehq: boolean;
  color: string;
}

export interface Wanted {
  id: string;
  title: string;
  start: string;
  end: string;
  description: string;
  color: string;
}

export interface Pushed {
  added: number;
  changed: number;
  removed: number;
}

interface RawEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  all_day: boolean;
  location: string;
  calendar: string;
}

const desktop = () => isTauri();
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export const google = {
  status(): Promise<GoogleStatus> {
    if (!desktop())
      return Promise.resolve({
        hasClient: true,
        connected: true,
        writes: true,
        calendarId: "demo",
      });
    return invoke("google_status");
  },
  setClient(clientId: string, clientSecret: string): Promise<GoogleStatus> {
    return invoke("google_set_client", { clientId, clientSecret });
  },
  connect(): Promise<GoogleStatus> {
    return invoke("google_connect", { timeZone: timeZone() });
  },
  disconnect(): Promise<GoogleStatus> {
    return invoke("google_disconnect");
  },
  setWrite(on: boolean): Promise<GoogleStatus> {
    return invoke("google_set_write", { on });
  },
  calendars(): Promise<CalendarInfo[]> {
    if (!desktop()) return Promise.resolve(DEMO_CALENDARS);
    return invoke("google_calendars");
  },
  async events(
    calendars: CalendarInfo[],
    chosen: string[],
    from: Date,
    to: Date,
  ): Promise<Fixed[]> {
    const ids = chosen.length || desktop() ? chosen : DEMO_CALENDARS.map((c) => c.id);
    if (!ids.length) return [];
    const raw: RawEvent[] = desktop()
      ? await invoke("google_events", {
          calendars: ids,
          from: from.toISOString(),
          to: to.toISOString(),
        })
      : demoEvents(from);
    const names = new Map(calendars.map((c) => [c.id, c.name]));
    return raw.map((e) => ({
      id: `${e.calendar}/${e.id}`,
      title: e.title || "Busy",
      start: e.start,
      end: e.end,
      allDay: e.all_day,
      location: e.location,
      calendar: e.calendar,
      calendarName: names.get(e.calendar),
    }));
  },
  push(from: Date, to: Date, events: Wanted[]): Promise<Pushed> {
    if (!desktop()) return Promise.resolve({ added: events.length, changed: 0, removed: 0 });
    return invoke("google_push", {
      from: from.toISOString(),
      to: to.toISOString(),
      events,
      timeZone: timeZone(),
    });
  },
};

const DEMO_CALENDARS: CalendarInfo[] = [
  { id: "demo-uni", name: "Uni timetable", primary: false, lifehq: false, color: "#7986cb" },
  { id: "demo-me", name: "Personal", primary: true, lifehq: false, color: "#33b679" },
];

/** A made-up fortnight: classes on weekdays, Sunday mass, a dinner on Friday. */
function demoEvents(monday: Date): RawEvent[] {
  const events: RawEvent[] = [];
  const at = (day: number, h: number, m = 0) =>
    new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + day, h, m).toISOString();
  const classes: [number, number, number, string][] = [
    [0, 9, 11, "Algorithms"],
    [0, 11, 13, "Computer networks"],
    [1, 15, 17, "Cybersecurity"],
    [1, 17, 19, "Cybersecurity lab"],
    [2, 9, 13, "Software engineering"],
    [3, 10, 12, "Algorithms"],
    [4, 9, 11, "Computer networks"],
  ];
  for (const week of [0, 7]) {
    for (const [day, from, to, title] of classes) {
      events.push({
        id: `c${week + day}${from}`,
        title,
        start: at(week + day, from),
        end: at(week + day, to),
        all_day: false,
        location: "Uni",
        calendar: "demo-uni",
      });
    }
    events.push({
      id: `m${week}`,
      title: "Mass",
      start: at(week + 6, 11),
      end: at(week + 6, 12),
      all_day: false,
      location: "Cathedral",
      calendar: "demo-me",
    });
    events.push({
      id: `d${week}`,
      title: "Dinner with Ana",
      start: at(week + 4, 20, 30),
      end: at(week + 4, 22, 30),
      all_day: false,
      location: "",
      calendar: "demo-me",
    });
  }
  return events;
}
