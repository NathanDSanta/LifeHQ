import type { Component } from "svelte";
import { isTauri } from "../../fs/tauriStore";
import AppearanceSettings from "./AppearanceSettings.svelte";
import DangerZone from "./DangerZone.svelte";
import DesktopSettings from "./DesktopSettings.svelte";
import EditorSettings from "./EditorSettings.svelte";
import GeneralSettings from "./GeneralSettings.svelte";
import KeymapSettings from "./KeymapSettings.svelte";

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
