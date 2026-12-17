import type { Component } from "svelte";
import { isTauri } from "../../fs/tauriStore";
import AppearanceSettings from "./AppearanceSettings.svelte";
import DangerZone from "./DangerZone.svelte";
import DesktopSettings from "./DesktopSettings.svelte";
import EditorSettings from "./EditorSettings.svelte";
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
      blurb: "Your vault and your profile.",
      component: GeneralSettings,
    },
    {
      id: "appearance",
      label: "Appearance",
      icon: "palette",
      blurb: "Theme, folder colours and banners.",
      component: AppearanceSettings,
    },
    {
      id: "editor",
      label: "Editor",
      icon: "pencil",
      blurb: "How notes are edited.",
      component: EditorSettings,
    },
    {
      id: "keys",
      label: "Keymaps",
      icon: "key",
      blurb: "Change any shortcut or leader key.",
      component: KeymapSettings,
    },
    {
      id: "planner",
      label: "Planner",
      icon: "calendar-clock",
      blurb: "Your day, Google Calendar, and the trips around events.",
      component: PlannerSettings,
    },
    {
      id: "github",
      label: "GitHub",
      icon: "git-branch",
      blurb: "Your GitHub App, repository notes, and how project tasks move.",
      component: GitHubSettings,
    },
    {
      id: "sync",
      label: "Sync",
      icon: "refresh-cw",
      blurb: "Your devices, kept the same, encrypted end to end.",
      component: SyncSettings,
    },
    {
      id: "backups",
      label: "Backups",
      icon: "database-backup",
      blurb: "Encrypted copies of the whole vault, to keep anywhere.",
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
  if (isTauri()) {
    list.push({
      id: "desktop",
      label: "Desktop",
      icon: "monitor-smartphone",
      blurb: "Things that live outside the window.",
      component: DesktopSettings,
    });
  }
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
