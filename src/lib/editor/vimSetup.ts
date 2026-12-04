import { Vim } from "@replit/codemirror-vim";
import type { EditorView } from "@codemirror/view";
import { cmdline } from "../cmdline/cmdline.svelte";
import { keys } from "../keys/keys.svelte";
import { runAction } from "../keys/actions";
import { flash } from "./flash.svelte";

type CM = { cm6: EditorView };

let done = false;

/**
 * Teaches the editor's Vim the parts of the Neovim config that live inside a buffer:
 * <Space> as leader, ":" through the noice-style cmdline, flash on s, S and /,
 * centred n/N and <C-d>/<C-u>, and gt/gT for tabs. Everything else is stock Vim.
 * (<C-w> window moves are handled by the app's key handler before Vim sees them.)
 */
export function setupVim() {
  if (done) return;
  done = true;

  Vim.defineAction("lhqLeader", () => keys.startLeader());
  Vim.defineAction("lhqCmdline", () => cmdline.openEx());
  Vim.defineAction("lhqCmdlineRange", () => cmdline.openEx("'<,'>"));
  Vim.defineAction("lhqFlashJump", (cm) => flash.start((cm as unknown as CM).cm6, "jump"));
  Vim.defineAction("lhqFlashBlocks", (cm) => flash.start((cm as unknown as CM).cm6, "blocks"));
  Vim.defineAction("lhqFlashSearch", (cm) => flash.start((cm as unknown as CM).cm6, "search"));
  Vim.defineAction("lhqNext", (cm) => flash.repeat((cm as unknown as CM).cm6, false));
  Vim.defineAction("lhqPrev", (cm) => flash.repeat((cm as unknown as CM).cm6, true));

  for (const context of ["normal", "visual"]) {
    Vim.mapCommand("<Space>", "action", "lhqLeader", {}, { context });
    Vim.mapCommand("s", "action", "lhqFlashJump", {}, { context });
    Vim.mapCommand("S", "action", "lhqFlashBlocks", {}, { context });
  }
  Vim.mapCommand(":", "action", "lhqCmdline", {}, { context: "normal" });
  Vim.mapCommand(":", "action", "lhqCmdlineRange", {}, { context: "visual" });
  Vim.mapCommand("/", "action", "lhqFlashSearch", {}, { context: "normal" });
  Vim.mapCommand("n", "action", "lhqNext", {}, { context: "normal" });
  Vim.mapCommand("N", "action", "lhqPrev", {}, { context: "normal" });

  // "Keeping the cursor centered" from keybinds.lua.
  Vim.noremap("<C-d>", "<C-d>zz", "normal");
  Vim.noremap("<C-u>", "<C-u>zz", "normal");

  Vim.defineAction("lhqTabNext", () => runAction("tab.next"));
  Vim.defineAction("lhqTabPrev", () => runAction("tab.prev"));
  Vim.mapCommand("gt", "action", "lhqTabNext", {}, { context: "normal" });
  Vim.mapCommand("gT", "action", "lhqTabPrev", {}, { context: "normal" });

  // ":w", ":q" and friends typed through Vim's own prompt still reach LifeHQ.
  Vim.defineEx("write", "w", () => runAction("file.save"));
  Vim.defineEx("quit", "q", () => runAction("tab.close"));
}
