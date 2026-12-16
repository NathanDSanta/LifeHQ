import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "../fs/tauriStore";

/** Opens a web link in the system browser (the opener plugin's own command in the app). */
export function openExternal(url: string) {
  if (isTauri()) void invoke("plugin:opener|open_url", { url });
  else window.open(url, "_blank", "noopener");
}
