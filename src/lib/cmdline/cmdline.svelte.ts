/**
 * The floating command line, like noice.nvim's cmdline popup.
 * It has two sides: ":" runs commands, and anything else searches your notes.
 * Typing ":" first in search switches to commands.
 */
export type CmdlineKind = "ex" | "search";

class Cmdline {
  open = $state(false);
  kind = $state<CmdlineKind>("search");
  text = $state("");

  openEx(initial = "") {
    this.show("ex", initial);
  }

  openSearch(initial = "") {
    this.show("search", initial);
  }

  close() {
    this.open = false;
    this.text = "";
  }

  private show(kind: CmdlineKind, text: string) {
    this.kind = kind;
    this.text = text;
    this.open = true;
  }
}

export const cmdline = new Cmdline();
