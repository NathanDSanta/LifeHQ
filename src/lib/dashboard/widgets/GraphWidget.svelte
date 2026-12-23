<script lang="ts">
  import { app } from "../../app/state.svelte";
  import { noteIndex } from "../../app/noteIndex.svelte";
  import { buildGraph, type GraphNode } from "../../graph/graph";
  import GraphCanvas from "../../graph/GraphCanvas.svelte";
  import { graphState, nodeColors } from "../../graph/graphStore.svelte";

  /** A small graph of linked notes on the dashboard; click a dot to open the note. */
  let host = $state<HTMLElement>();

  const graph = $derived(
    buildGraph(noteIndex.notes, noteIndex.resolve, { missing: false, orphans: false }),
  );
  const colorOf = $derived.by(() => {
    void app.settings.theme;
    void app.settings.folderColors;
    void graphState.folders;
    return host ? nodeColors(host) : () => "#888";
  });

  $effect(() => {
    void app.revision;
    void graphState.loadFolders();
  });

  function open(node: GraphNode) {
    if (node.path) app.open(node.path);
  }
</script>

<div class="widget" bind:this={host}>
  {#if host && graph.nodes.length}
    <GraphCanvas {graph} {colorOf} compact onopen={open} />
  {:else if host}
    <p class="muted">Link notes with [[ ]] and they show up here.</p>
  {/if}
  <button class="ghost more" onclick={() => app.go("graph")}>Open graph</button>
</div>

<style>
  .widget {
    position: relative;
    height: 100%;
    min-height: 0;
    overflow: hidden;
  }
  p {
    margin: 8px 0;
  }
  .more {
    position: absolute;
    right: 0;
    bottom: 0;
    font-size: 13px;
    color: var(--muted);
    padding: 4px 6px;
  }
  .more:hover {
    color: var(--text);
  }
</style>
