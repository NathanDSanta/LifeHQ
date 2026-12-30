<script lang="ts">
  import { noteIndex } from "../app/noteIndex.svelte";
  import { ui } from "../app/ui.svelte";
  import { noteKind } from "../notes/kind";
  import { boardOf } from "../projects/folder";
  import { readProjects } from "../projects/projects";
  import NotePane from "../notes/NotePane.svelte";
  import DashboardView from "../views/DashboardView.svelte";
  import GitHubView from "../views/GitHubView.svelte";
  import MapView from "../views/MapView.svelte";
  import PlannerView from "../views/PlannerView.svelte";
  import ProjectBoard from "../views/ProjectBoard.svelte";
  import ProjectsView from "../views/ProjectsView.svelte";
  import TasksView from "../views/TasksView.svelte";
  import type { Pane } from "./panes";
  import { pathOf, workspace } from "./workspace.svelte";

  let {
    pane,
    col,
    row,
    focused,
    split,
  }: { pane: Pane; col: number; row: number; focused: boolean; split: boolean } = $props();

  const tab = $derived(pane.tabs[pane.active]);
  const note = $derived(tab ? pathOf(tab) : null);
  /** A board note shows its project's tasks in columns, unless you're editing it as text. */
  const board = $derived.by(() => {
    if (!note || ui.asText === note || tab?.kind !== "note") return null;
    const content = noteIndex.notes.find((n) => n.path === note)?.content;
    if (!content || noteKind(note, content) !== "board") return null;
    const projects = readProjects(noteIndex.notes);
    return projects.find((p) => boardOf(p.path, noteIndex.notes) === note)?.path ?? null;
  });
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<section class="pane" class:dim={split && !focused} onmousedown={() => workspace.focus(col, row)}>
  <div class="content">
    {#if board}
      {#key board}<ProjectBoard path={board} />{/key}
    {:else if note}
      {#key note}<NotePane path={note} {focused} />{/key}
    {:else if tab?.kind === "dashboard"}
      <DashboardView {tab} {col} {row} index={pane.active} />
    {:else if tab?.kind === "project" && tab.path}
      {#key tab.path}<ProjectBoard path={tab.path} />{/key}
    {:else if tab?.kind === "github"}<GitHubView repo={tab.repo} />
    {:else if tab?.kind === "tasks"}<TasksView />
    {:else if tab?.kind === "planner"}<PlannerView />
    {:else if tab?.kind === "map"}<MapView />
    {:else if tab?.kind === "projects"}<ProjectsView />{/if}
  </div>
</section>

<style>
  .pane {
    position: relative;
    min-width: 0;
    min-height: 0;
    height: 100%;
    opacity: 1;
    transition: opacity var(--quick);
  }
  /* Side by side, the pane you are in is the bright one. */
  .pane.dim {
    opacity: 0.72;
  }
  .content {
    height: 100%;
    position: relative;
  }
</style>
