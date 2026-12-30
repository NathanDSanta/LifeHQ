import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "../fs/tauriStore";
import { addDays } from "../dashboard/calendar";
import { isoDate } from "../vault/daily";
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
  free: boolean;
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
      : demoEvents(from, to);
    const names = new Map(calendars.map((c) => [c.id, c.name]));
    return raw.map((e) => ({
      id: `${e.calendar}/${e.id}`,
      title: e.title || "Busy",
      start: e.start,
      end: e.end,
      allDay: e.all_day,
      free: e.free,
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

/** Made up: classes on weekdays, Sunday mass, a dinner on Friday, and a few days of the year. */
function demoEvents(from: Date, to: Date): RawEvent[] {
  const events: RawEvent[] = [];
  const add = (
    day: Date,
    [start, end]: [number, number],
    title: string,
    more: Partial<RawEvent>,
  ) => {
    const at = (h: number) =>
      new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, h * 60).toISOString();
    events.push({
      id: `${isoDate(day)}-${start}`,
      title,
      start: at(start),
      end: at(end),
      all_day: false,
      free: false,
      location: "",
      calendar: "demo-me",
      ...more,
    });
  };
  const uni = { location: "Uni", calendar: "demo-uni" };
  const classes: Record<number, [number, number, string][]> = {
    1: [
      [9, 11, "Algorithms"],
      [11, 13, "Computer networks"],
    ],
    2: [
      [15, 17, "Cybersecurity"],
      [17, 19, "Cybersecurity lab"],
    ],
    3: [[9, 13, "Software engineering"]],
    4: [[10, 12, "Algorithms"]],
    5: [[9, 11, "Computer networks"]],
  };
  const yearly: Record<string, string> = {
    "01-06": "Epiphany",
    "04-23": "Sant Jordi",
    "06-24": "Sant Joan",
    "12-25": "Christmas Day",
  };
  for (let day = from; day < to; day = addDays(day, 1)) {
    const summer = day.getMonth() === 6 || day.getMonth() === 7;
    if (!summer)
      for (const [start, end, title] of classes[day.getDay()] ?? [])
        add(day, [start, end], title, uni);
    if (day.getDay() === 0) add(day, [11, 12], "Mass", { location: "Cathedral" });
    if (day.getDay() === 5) add(day, [20.5, 22.5], "Dinner with Ana", {});
    const special = yearly[isoDate(day).slice(5)];
    if (special)
      add(day, [0, 24], special, {
        id: `${isoDate(day)}-day`,
        all_day: true,
        free: true,
        start: isoDate(day),
        end: isoDate(addDays(day, 1)),
      });
  }
  return events;
}
