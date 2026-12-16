import type { ExSpec } from "./ex";

/** A few command specs shaped like the real ones, for tests that should not load the app. */
export const COMMANDS_FOR_TEST: ExSpec[] = [
  { name: "write", short: "w", desc: "Save" },
  { name: "vsplit", short: "vs", desc: "Split right", complete: "note" },
  { name: "set", short: "se", desc: "Options", complete: "set" },
  { name: "map", desc: "Map keys", complete: "action" },
];
