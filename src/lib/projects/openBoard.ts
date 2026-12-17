import { noteIndex } from "../app/noteIndex.svelte";
import { notify } from "../cmdline/notify.svelte";
import { workspace } from "../workspace/workspace.svelte";
import { readProjects } from "./projects";

/** Opens a project's board: the one named, the open note's, or the only active one. */
export function board(args = "") {
  const projects = readProjects(noteIndex.notes);
  const name = args.trim().toLowerCase();
  const pick = name
    ? projects.find((p) => p.name.toLowerCase() === name || p.key?.toLowerCase() === name)
    : (projects.find((p) => p.path === workspace.activePath) ??
      (projects.filter((p) => p.status === "active").length === 1
        ? projects.find((p) => p.status === "active")
        : undefined));
  if (!pick)
    return notify.show(
      name ? `No project called ${args.trim()}` : "Open a project note, or :Board Name",
      "warn",
    );
  workspace.open({ kind: "project", path: pick.path });
}
