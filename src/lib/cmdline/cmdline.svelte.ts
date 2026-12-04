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
  /** Vim normal mode inside the cmdline itself (after <Esc>, when vim mode is on). */
  normal = $state(false);

  openEx(initial = "") {
    this.show("ex", initial);
  }

  openSearch(initial = "") {
    this.show("search", initial);
  }

  /** <leader> in the cmdline's normal mode swaps between commands and search. */
  swap() {
    this.show(this.kind === "ex" ? "search" : "ex", "");
  }

  close() {
    this.open = false;
    this.text = "";
    this.normal = false;
  }

  private show(kind: CmdlineKind, text: string) {
    this.kind = kind;
    this.text = text;
    this.normal = false;
    this.open = true;
  }
}

export const cmdline = new Cmdline();
