import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "../fs/tauriStore";

/**
 * The desktop app's sync, backup and server commands. In the browser preview there is
 * no Rust side, so a small pretend version answers instead, to show what it looks like.
 */

export interface Overview {
  deviceName: string;
  serverUrl: string;
  serverTokenSet: boolean;
  syncEnabled: boolean;
  paired: boolean;
  lan: boolean;
  manual: string[];
  backupKeySet: boolean;
  backupFolder: string;
  schedule: "off" | "daily" | "weekly";
  keep: number;
  toServer: boolean;
  lastBackup: number | null;
}

export interface PeerStatus {
  device: string;
  name: string;
  via: "lan" | "server" | "address" | "incoming" | string;
  addrs: string[];
  lastSeen: number;
  lastSync: number | null;
  route: "direct" | "relay" | null;
  error: string | null;
}

export interface SyncStatus {
  running: boolean;
  port: number;
  syncing: boolean;
  lastRun: number | null;
  error: string | null;
  peers: PeerStatus[];
  conflicts: string[];
}

export interface BackupFile {
  path?: string;
  name: string;
  size: number;
  created: number;
}

export interface BackupLists {
  folder: string;
  local: BackupFile[];
  server: BackupFile[];
  vault: string | null;
  serverError: string | null;
}

export interface BackupDone {
  path: string;
  files: number;
  bytes: number;
  uploaded: boolean;
  uploadError: string | null;
}

export interface RemoteVault {
  vault: string;
  count: number;
  latest: number;
  bytes: number;
}

export type RestoreFrom = { file: string } | { server: { vault: string; name: string } };

export const EMPTY_STATUS: SyncStatus = {
  running: false,
  port: 0,
  syncing: false,
  lastRun: null,
  error: null,
  peers: [],
  conflicts: [],
};

/** Calls a command; in the browser, the pretend version. */
function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  return isTauri() ? invoke<T>(command, args) : demo<T>(command, args ?? {});
}

export const syncApi = {
  overview: () => call<Overview>("sync_overview"),
  renameDevice: (name: string) => call<void>("device_rename", { name }),
  saveServer: (url: string, token: string) => call<void>("server_save", { url, token }),
  checkServer: () => call<string>("server_check"),
  serverVaults: () => call<RemoteVault[]>("server_vaults"),
  serverBackups: (vault: string) => call<BackupFile[]>("server_backups", { vault }),
  pairNew: () => call<string>("sync_pair_new"),
  pairJoin: (code: string) => call<void>("sync_pair_join", { code }),
  code: () => call<string>("sync_code"),
  forget: () => call<void>("sync_forget"),
  options: (enabled: boolean, lan: boolean, manual: string[]) =>
    call<void>("sync_options", { enabled, lan, manual }),
  now: () => call<void>("sync_now"),
  status: () => call<SyncStatus>("sync_status"),
  setPassphrase: (passphrase: string) => call<void>("backup_passphrase", { passphrase }),
  backupOptions: (o: {
    folder: string | null;
    schedule: string;
    keep: number;
    toServer: boolean;
  }) => call<void>("backup_options", o),
  backupNow: (file?: string) => call<BackupDone>("backup_run", { file: file ?? null }),
  backups: () => call<BackupLists>("backup_list"),
  restore: (from: RestoreFrom, target: string, passphrase?: string) =>
    call<{ files: number; bytes: number }>("backup_restore", {
      from,
      target,
      passphrase: passphrase ?? null,
    }),
  deleteServerBackups: () => call<number>("backup_delete_server"),
};

// The browser preview's pretend sync: enough to try the settings pages.

const now = () => Math.floor(Date.now() / 1000);
const pretend = {
  overview: {
    deviceName: "Browser preview",
    serverUrl: "",
    serverTokenSet: false,
    syncEnabled: false,
    paired: false,
    lan: true,
    manual: [] as string[],
    backupKeySet: false,
    backupFolder: "Documents/LifeHQ Backups",
    schedule: "off",
    keep: 10,
    toServer: false,
    lastBackup: null as number | null,
  } satisfies Overview as Overview,
  local: [] as BackupFile[],
};

async function demo<T>(command: string, args: Record<string, unknown>): Promise<T> {
  const o = pretend.overview;
  const answers: Record<string, () => unknown> = {
    sync_overview: () => ({ ...o, manual: [...o.manual] }),
    device_rename: () => (o.deviceName = String(args.name)),
    server_save: () => {
      o.serverUrl = String(args.url);
      if (args.token) o.serverTokenSet = true;
    },
    server_check: () => {
      throw "the browser preview can't reach a server";
    },
    server_vaults: () => [],
    server_backups: () => [],
    sync_pair_new: () => {
      o.paired = o.syncEnabled = true;
      return "LHQ1-DEMO-ONLY-NOT-A-REAL-CODE-USE-THE-DESKTOP-APP";
    },
    sync_pair_join: () => (o.paired = o.syncEnabled = true),
    sync_code: () => "LHQ1-DEMO-ONLY-NOT-A-REAL-CODE-USE-THE-DESKTOP-APP",
    sync_forget: () => (o.paired = o.syncEnabled = false),
    sync_options: () => {
      o.syncEnabled = Boolean(args.enabled) && o.paired;
      o.lan = Boolean(args.lan);
      o.manual = args.manual as string[];
    },
    sync_now: () => {},
    sync_status: () => ({
      ...EMPTY_STATUS,
      running: o.syncEnabled,
      port: o.syncEnabled ? 47660 : 0,
      lastRun: o.syncEnabled ? Date.now() - 40_000 : null,
      peers: o.syncEnabled
        ? [
            {
              device: "demo-desktop",
              name: "Desktop (example)",
              via: "lan",
              addrs: ["192.168.1.20:47660"],
              lastSeen: Date.now(),
              lastSync: Date.now() - 40_000,
              route: "direct",
              error: null,
            },
            {
              device: "demo-laptop",
              name: "Laptop (example)",
              via: "server",
              addrs: [],
              lastSeen: Date.now() - 60_000,
              lastSync: Date.now() - 3_600_000,
              route: "relay",
              error: null,
            },
          ]
        : [],
    }),
    backup_passphrase: () => (o.backupKeySet = true),
    backup_options: () => {
      o.backupFolder = (args.folder as string) || o.backupFolder;
      o.schedule = args.schedule as Overview["schedule"];
      o.keep = Number(args.keep);
      o.toServer = Boolean(args.toServer);
    },
    backup_run: () => {
      if (!o.backupKeySet) throw "set a backup passphrase first";
      const name = `${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}Z.lhqbackup`;
      pretend.local.unshift({ name, size: 48_213, created: now() });
      o.lastBackup = now();
      return { path: `${o.backupFolder}/${name}`, files: 4, bytes: 48_213, uploaded: false };
    },
    backup_list: () => ({
      folder: o.backupFolder,
      local: [...pretend.local],
      server: [],
      vault: null,
      serverError: null,
    }),
    backup_restore: () => {
      throw "restoring needs the desktop app";
    },
    backup_delete_server: () => 0,
  };
  const answer = answers[command];
  if (!answer) throw `unknown command ${command}`;
  return answer() as T;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) ((value /= 1024), unit++);
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

/** "just now", "5 min ago", "3 h ago", "2 days ago". */
export function ago(ms: number | null, now = Date.now()): string {
  if (!ms) return "never";
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 45) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  const days = Math.round(s / 86_400);
  return days === 1 ? "yesterday" : `${days} days ago`;
}
