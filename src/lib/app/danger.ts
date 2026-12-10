import { invoke } from "@tauri-apps/api/core";
import { notify } from "../cmdline/notify.svelte";
import { LAYOUT_PATH } from "../dashboard/layoutStore";
import { BOARDS_PATH } from "../dashboard/boardStore.svelte";
import { isTauri } from "../fs/tauriStore";
import { ICONS_PATH } from "../sidebar/noteIcons";
import { dialog } from "../ui/dialog.svelte";
import { WORKSPACE_PATH } from "../workspace/workspace.svelte";
import { SETTINGS_PATH } from "./settings";
import { app } from "./state.svelte";
import { syncApi } from "../sync/api";
import { sync } from "../sync/sync.svelte";

/** The danger zone's actions. Each one asks first; the worst ones want the vault's name typed. */

export async function emptyTrash() {
  const sure = await dialog.confirm({
    title: "Empty the trash?",
    body: "Deleted notes and folders in the vault's .trash are gone for good.",
    confirm: "Empty trash",
    danger: true,
  });
  if (!sure) return;
  await app.vault?.emptyTrash();
  notify.show("Trash emptied");
}

export async function resetKeymaps() {
  const sure = await dialog.confirm({
    title: "Reset every keymap?",
    body: "Your own key changes are dropped; the defaults come back.",
    confirm: "Reset keymaps",
    danger: true,
  });
  if (sure) await app.updateSettings({ keymaps: { leader: {}, ctrl: {} } });
}

export async function resetDashboard() {
  const sure = await dialog.confirm({
    title: "Reset the dashboards?",
    body: "Every dashboard design is removed; you get the starting one back.",
    confirm: "Reset dashboards",
    danger: true,
  });
  if (!sure) return;
  await app.fileStore?.remove(BOARDS_PATH);
  await app.fileStore?.remove(LAYOUT_PATH);
  location.reload();
}

/** Settings, layout, icons and what this computer remembers go back to defaults. Notes stay. */
export async function resetApp() {
  const sure = await dialog.confirm({
    title: "Reset LifeHQ?",
    body: "Settings, tabs, icons, the dashboard and this computer's saved choices go back to how they were at the start. Your notes stay.",
    confirm: "Reset LifeHQ",
    danger: true,
    typeToConfirm: "reset",
  });
  if (!sure) return;
  for (const path of [SETTINGS_PATH, WORKSPACE_PATH, ICONS_PATH, LAYOUT_PATH, BOARDS_PATH]) {
    await app.fileStore?.remove(path);
  }
  if (isTauri()) await invoke("app_reset");
  location.reload();
}

/** Moves the whole vault folder to the system trash; LifeHQ then starts a fresh one. */
export async function deleteVault() {
  const name = app.vaultName;
  const sure = await dialog.confirm({
    title: `Delete the vault "${name}"?`,
    body: isTauri()
      ? `Every note in ${app.rootPath} goes to your system trash. Synced devices keep their copy.`
      : "The demo vault is cleared.",
    confirm: "Delete this vault",
    danger: true,
    typeToConfirm: name,
  });
  if (!sure) return;
  if (isTauri()) {
    try {
      await invoke("vault_delete");
    } catch (error) {
      return notify.show(String(error), "error");
    }
  }
  location.reload();
}

/** This computer leaves the sync group. Its notes stay; it just stops syncing. */
export async function leaveSync() {
  const sure = await dialog.confirm({
    title: "Leave the sync group?",
    body: "This computer stops syncing and forgets the pairing code. Your notes stay here and on your other devices.",
    confirm: "Leave",
    danger: true,
  });
  if (!sure) return;
  await syncApi.forget();
  await sync.refresh();
  notify.show("This computer left the sync group");
}

/** Removes every backup of this vault from the server. Local backup files stay. */
export async function deleteServerBackups() {
  const sure = await dialog.confirm({
    title: "Delete this vault's backups on the server?",
    body: "Backup files on this computer are not touched.",
    confirm: "Delete server backups",
    danger: true,
    typeToConfirm: "delete",
  });
  if (!sure) return;
  try {
    const count = await syncApi.deleteServerBackups();
    notify.show(`Deleted ${count} backups from the server`);
  } catch (error) {
    notify.show(String(error), "error");
  }
}
