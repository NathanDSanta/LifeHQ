<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { linkTo, copyText, renameEntry, deleteEntry } from "../app/fileActions";
  import { openEntries } from "../app/menus";
  import { runEx } from "../cmdline/commands";
  import type { GraphPrefs } from "../app/settings";
  import { buildGraph, type GraphNode } from "../graph/graph";
  import GraphCanvas from "../graph/GraphCanvas.svelte";
  import { graphState, nodeColors } from "../graph/graphStore.svelte";
  import { folderColor, childRange, paletteRange } from "../sidebar/folderColors";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import { workspace } from "../workspace/workspace.svelte";

  let host = $state<HTMLElement>();
  let canvas = $state<ReturnType<typeof GraphCanvas>>();
  let query = $state("");

  const prefs = $derived(app.settings.graph);
  const graph = $derived(
    buildGraph(noteIndex.notes, noteIndex.resolve, {
      missing: prefs.missing,
      orphans: prefs.orphans,
      focus: graphState.focus ? { path: graphState.focus, depth: prefs.depth } : null,
    }),
  );
  const matches = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return new Set(graph.nodes.filter((n) => n.label.toLowerCase().includes(q)).map((n) => n.id));
  });
  const colorOf = $derived.by(() => {
    void app.settings.theme;
    void app.settings.folderColors;
    void graphState.folders;
    return host ? nodeColors(host) : () => "#888";
  });

  /** Folder colours shown as a legend, so the dots make sense. */
  const legend = $derived.by(() => {
    const range = paletteRange(app.settings.folderColors);
    const folders = graphState.folders;
    const used = new Set(graph.nodes.map((n) => n.group));
    return folders
      .map((name, i) => ({
        name,
        color: folderColor(
          app.settings.folderColors,
          range && childRange(range, i, folders.length),
        ),
      }))
      .filter((f) => used.has(f.name));
  });

  $effect(() => {
    void app.revision;
    void graphState.loadFolders();
  });

  function setPrefs(patch: Partial<GraphPrefs>) {
    void app.updateSettings({ graph: { ...prefs, ...patch } });
  }

  function open(node: GraphNode, split: boolean) {
    if (!node.path) return void runEx(`edit ${node.label}`);
    if (split) workspace.openSplit({ kind: "note", path: node.path });
    else app.open(node.path);
  }

  function menu(event: MouseEvent, node: GraphNode) {
    if (!node.path) {
      contextMenu.show(event, [
        {
          label: `Create "${node.label}"`,
          icon: "file-plus",
          run: () => runEx(`edit ${node.label}`),
        },
      ]);
      return;
    }
    const path = node.path;
    contextMenu.show(event, [
      ...openEntries(path),
      { label: "Local graph of this note", icon: "locate", run: () => (graphState.focus = path) },
      "-",
      { label: "Copy link", icon: "link", run: () => copyText(linkTo(path), "the link") },
      { label: "Rename…", icon: "pencil", run: () => renameEntry(path, false) },
      { label: "Delete", icon: "trash-2", danger: true, run: () => deleteEntry(path, false) },
    ]);
  }

  /** Enter in the search opens the first match. */
  function onSearchKey(event: KeyboardEvent) {
    event.stopPropagation();
    if (event.key === "Escape") ((query = ""), (event.target as HTMLElement).blur());
    if (event.key !== "Enter" || !matches?.size) return;
    const first = graph.nodes.find((n) => matches.has(n.id));
    if (first) open(first, event.ctrlKey);
  }

  const focusTitle = $derived(
    graphState.focus ? graphState.focus.replace(/^.*\//, "").replace(/\.md$/, "") : "",
  );
</script>

<section class="graph" bind:this={host}>
  <div class="stage">
    {#if host}
      <GraphCanvas
        bind:this={canvas}
        {graph}
        {colorOf}
        {matches}
        center={graphState.focus}
        onopen={open}
        onmenu={menu}
      />
    {/if}
  </div>

  <div class="toolbar card">
    <label class="search">
      <LucideIcon name="search" size={14} />
      <input
        bind:value={query}
        placeholder="Find a note"
        onkeydown={onSearchKey}
        spellcheck="false"
      />
    </label>
    {#if graphState.focus}
      <span class="chip" title="Showing notes near this one">
        <LucideIcon name="locate" size={13} />
        {focusTitle}
        <select
          value={prefs.depth}
          onchange={(e) => setPrefs({ depth: Number(e.currentTarget.value) })}
          title="How many links away"
        >
          {#each [1, 2, 3] as d (d)}<option value={d}>
              {d}
              {d === 1 ? "link" : "links"}
            </option>{/each}
        </select>
        <button
          class="ghost x"
          title="Show the whole vault"
          onclick={() => (graphState.focus = null)}
        >
          <LucideIcon name="x" size={13} />
        </button>
      </span>
    {:else}
      <label class="toggle">
        <input
          type="checkbox"
          checked={prefs.orphans}
          onchange={(e) => setPrefs({ orphans: e.currentTarget.checked })}
        />
        Unlinked notes
      </label>
    {/if}
    <label class="toggle">
      <input
        type="checkbox"
        checked={prefs.missing}
        onchange={(e) => setPrefs({ missing: e.currentTarget.checked })}
      />
      Missing notes
    </label>
  </div>

  <div class="corner">
    <button
      class="ghost tool"
      title="Fit to screen (double-click the background)"
      onclick={() => canvas?.fit()}
    >
      <LucideIcon name="crosshair" size={16} />
    </button>
    <button class="ghost tool" title="Lay out again" onclick={() => canvas?.relayout()}>
      <LucideIcon name="refresh-cw" size={16} />
    </button>
  </div>

  {#if legend.length}
    <ul class="legend">
      {#each legend as item (item.name)}
        <li><span class="dot" style:background={item.color}></span>{item.name}</li>
      {/each}
    </ul>
  {/if}

  <p class="stats muted">{graph.nodes.length} notes · {graph.links.length} links</p>
</section>

<style>
  .graph {
    position: relative;
    height: 100%;
    overflow: hidden;
  }
  .stage {
    position: absolute;
    inset: 0;
  }
  .toolbar {
    position: absolute;
    top: 0.8rem;
    left: 0.8rem;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.4rem 0.9rem;
    padding: 0.35rem 0.6rem;
    box-shadow: none;
    max-width: calc(100% - 6rem);
    font-size: 0.85rem;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--muted);
  }
  .search input {
    border: none;
    background: transparent;
    padding: 0.2rem 0;
    width: 9rem;
  }
  .search input:focus {
    outline: none;
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--muted);
    white-space: nowrap;
  }
  .toggle input {
    accent-color: var(--accent);
  }
  .chip {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--accent);
  }
  .chip select {
    padding: 0.1rem 0.3rem;
    font-size: 0.8rem;
  }
  .x {
    display: inline-flex;
    padding: 0.15rem;
  }
  .corner {
    position: absolute;
    top: 0.8rem;
    right: 0.8rem;
    display: flex;
    gap: 0.2rem;
  }
  .tool {
    display: inline-flex;
    padding: 0.4rem;
    color: var(--muted);
  }
  .tool:hover {
    color: var(--text);
    background: var(--panel-2);
  }
  .legend {
    position: absolute;
    left: 0.9rem;
    bottom: 0.8rem;
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem 0.8rem;
    max-width: 70%;
    font-size: 0.78rem;
    color: var(--muted);
    pointer-events: none;
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }
  .dot {
    width: 0.55rem;
    height: 0.55rem;
    border-radius: 50%;
  }
  .stats {
    position: absolute;
    right: 0.9rem;
    bottom: 0.8rem;
    margin: 0;
    font-size: 0.75rem;
    pointer-events: none;
  }
</style>
