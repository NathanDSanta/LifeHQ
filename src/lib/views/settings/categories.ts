import type { Component } from "svelte";
import DangerZone from "./DangerZone.svelte";
import GeneralSettings from "./GeneralSettings.svelte";
import KeymapSettings from "./KeymapSettings.svelte";
import BackupSettings from "./BackupSettings.svelte";
import ServerSettings from "./ServerSettings.svelte";
import SyncSettings from "./SyncSettings.svelte";
import PlannerSettings from "./PlannerSettings.svelte";
import GitHubSettings from "./GitHubSettings.svelte";

export interface Category {
  id: string;
  label: string;
  /** Lucide icon name. */
  icon: string;
  /** One line under the title. */
  blurb: string;
  component: Component;
  danger?: boolean;
}

/** The settings page, one category at a time. The danger zone stays last. */
export function categories(): Category[] {
  const list: Category[] = [
    {
      id: "general",
      label: "General",
      icon: "house",
      blurb: "How LifeHQ looks, and where your notes are.",
      component: GeneralSettings,
    },
    {
      id: "keys",
      label: "Shortcuts",
      icon: "keyboard",
      blurb: "Click one, then press the keys you want.",
      component: KeymapSettings,
    },
    {
      id: "planner",
      label: "Calendar",
      icon: "calendar-clock",
      blurb: "Your day, Google Calendar, and the trips around events.",
      component: PlannerSettings,
    },
    {
      id: "github",
      label: "GitHub",
      icon: "git-branch",
      blurb: "Pull requests that move your tasks, and local copies kept up to date.",
      component: GitHubSettings,
    },
    {
      id: "sync",
      label: "Sync",
      icon: "refresh-cw",
      blurb: "The same notes on all your devices, encrypted from one to the other.",
      component: SyncSettings,
    },
    {
      id: "backups",
      label: "Backups",
      icon: "database-backup",
      blurb: "Encrypted copies of everything, to keep anywhere.",
      component: BackupSettings,
    },
    {
      id: "server",
      label: "Server",
      icon: "server",
      blurb: "Your own LifeHQ server, for backups and syncing from afar.",
      component: ServerSettings,
    },
  ];
  list.push({
    id: "danger",
    label: "Danger zone",
    icon: "triangle-alert",
    blurb: "Resets and deletes. Each one asks first.",
    component: DangerZone,
    danger: true,
  });
  return list;
}
