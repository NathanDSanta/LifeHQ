<script lang="ts">
  import NotePane from "../notes/NotePane.svelte";
  import DashboardView from "../views/DashboardView.svelte";
  import MusicView from "../views/MusicView.svelte";
  import TasksView from "../views/TasksView.svelte";
  import GraphView from "../views/GraphView.svelte";
  import MapView from "../views/MapView.svelte";
  import PlannerView from "../views/PlannerView.svelte";
  import HobbiesView from "../views/HobbiesView.svelte";
  import ProjectBoard from "../views/ProjectBoard.svelte";
  import type { Pane } from "./panes";
  import type { PageKind } from "./tabInfo";
  import { workspace } from "./workspace.svelte";

  let {
    pane,
    col,
    row,
    focused,
    split,
  }: { pane: Pane; col: number; row: number; focused: boolean; split: boolean } = $props();

  const PAGES = {
    tasks: TasksView,
    music: MusicView,
    graph: GraphView,
    map: MapView,
    planner: PlannerView,
    hobbies: HobbiesView,
  };

  const tab = $derived(pane.tabs[pane.active]);

  // A page without a note takes the keys: leave any note editor so j, k and <Space> reach the app.
  $effect(() => {
    if (!focused || tab?.kind === "note") return;
    const el = document.activeElement as HTMLElement | null;
    if (el?.closest(".cm-editor")) el.blur();
  });
</script>

<!-- Its tabs live in the top bar while it has focus. -->
<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<section
  class="pane"
  class:focused={focused && split}
  onmousedown={() => workspace.focus(col, row)}
>
  <div class="content">
    {#if tab?.kind === "note" && tab.path}
      {#key tab.path}<NotePane path={tab.path} {focused} />{/key}
    {:else if tab?.kind === "dashboard"}
      <DashboardView {tab} {col} {row} index={pane.active} />
    {:else if tab?.kind === "project" && tab.path}
      {#key tab.path}<ProjectBoard path={tab.path} />{/key}
    {:else if tab}
      {@const Page = PAGES[tab.kind as Exclude<PageKind, "dashboard" | "project">]}
      <Page />
    {/if}
  </div>
</section>

<style>
  .pane {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    height: 100%;
    background: var(--panel);
    border-radius: var(--radius);
    overflow: hidden;
    box-shadow: inset 0 0 0 1px transparent;
    transition: box-shadow var(--quick);
  }
  .pane.focused {
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 45%, transparent);
  }
  .content {
    flex: 1;
    min-height: 0;
    position: relative;
  }
</style>
