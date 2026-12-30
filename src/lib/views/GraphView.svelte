<script lang="ts">
  import { app } from "../app/state.svelte";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { linkTo, copyText, renameEntry, deleteEntries } from "../app/fileActions";
  import { openEntries } from "../app/menus";
  import { openOrCreate } from "../app/create";
  import type { GraphPrefs } from "../app/settings";
  import { buildGraph, type GraphNode } from "../graph/graph";
  import { graphOf, playTime, timeline, type Moment } from "../graph/timeline";
  import GraphCanvas from "../graph/GraphCanvas.svelte";
  import { graphPalette, graphState, nodeColors } from "../graph/graphStore.svelte";
  import { rise } from "../ui/motion";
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

  // The story of the notes: they appear one by one, in the order they were made.
  let story = $state.raw<Moment[] | null>(null);
  let shown = $state(0);
  let playing = $state(false);
  let clock = 0;
  const visible = $derived(
    story ? graphOf(graph, new Set(story.slice(0, shown).map((m) => m.id))) : graph,
  );
  const day = $derived(
    story?.[shown - 1] &&
      new Date(story[shown - 1].at).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
  );

  async function tell() {
    const files = await app.fileStore!.times();
    story = timeline(graph, noteIndex.notes, files);
    shown = 0;
    play();
  }

  function play() {
    if (!story) return;
    if (shown >= story.length) shown = 0;
    playing = true;
    const each = playTime(story.length) / story.length;
    const start = performance.now() - shown * each;
    const next = (now: number) => {
      if (!story || !playing) return;
      shown = Math.min(Math.floor((now - start) / each) + 1, story.length);
      if (shown < story.length) clock = requestAnimationFrame(next);
      else playing = false;
    };
    clock = requestAnimationFrame(next);
  }

  function pause() {
    playing = false;
    cancelAnimationFrame(clock);
  }

  function closeStory() {
    pause();
    story = null;
  }

  // Another graph is another story.
  $effect(() => {
    void graph;
    return closeStory;
  });

  /** Folder colours shown as a legend, so the dots make sense. */
  const legend = $derived.by(() => {
    const range = paletteRange(graphPalette());
    const folders = graphState.folders;
    const used = new Set(graph.nodes.map((n) => n.group));
    return folders
      .map((name, i) => ({
        name,
        color: folderColor(graphPalette(), range && childRange(range, i, folders.length)),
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
    if (!node.path) return void openOrCreate(node.label);
    if (split) workspace.openSplit({ kind: "note", path: node.path });
    else app.open(node.path);
  }

  function menu(event: MouseEvent, node: GraphNode) {
    if (!node.path) {
      contextMenu.show(event, [
        {
          label: `Create "${node.label}"`,
          icon: "file-plus",
          run: () => openOrCreate(node.label),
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
      { label: "Delete", icon: "trash-2", danger: true, run: () => deleteEntries([path]) },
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
        graph={visible}
        growing={!!story}
        {colorOf}
        {matches}
        center={graphState.focus}
        onopen={open}
        onmenu={menu}
      />
    {/if}
  </div>

  <div class="toolbar">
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
        <LucideIcon name="locate" size={14} />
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
          class="ghost icon"
          title="Show the whole vault"
          onclick={() => (graphState.focus = null)}
        >
          <LucideIcon name="x" size={14} />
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
      class="ghost icon"
      title="Watch your notes grow"
      disabled={!!story || !graph.nodes.length}
      onclick={tell}
    >
      <LucideIcon name="play" size={16} />
    </button>
    <button
      class="ghost icon"
      title="Fit to screen (double-click the background)"
      onclick={() => canvas?.fit()}
    >
      <LucideIcon name="crosshair" size={16} />
    </button>
    <button class="ghost icon" title="Lay out again" onclick={() => canvas?.relayout()}>
      <LucideIcon name="refresh-cw" size={16} />
    </button>
  </div>

  {#if story}
    <div class="story" transition:rise>
      <button
        class="ghost icon"
        aria-label={playing ? "Pause" : "Play"}
        onclick={() => (playing ? pause() : play())}
      >
        <LucideIcon name={playing ? "pause" : "play"} size={16} />
      </button>
      <input
        type="range"
        min="0"
        max={story.length}
        bind:value={shown}
        oninput={pause}
        aria-label="How far along"
        aria-valuetext={day}
        style:--done="{(shown / story.length) * 100}%"
      />
      <span class="day">{day ?? ""}</span>
      <button class="ghost icon" aria-label="Show the whole graph" onclick={closeStory}>
        <LucideIcon name="x" size={16} />
      </button>
    </div>
  {:else if legend.length}
    <ul class="legend">
      {#each legend as item (item.name)}
        <li><span class="dot" style:background={item.color}></span>{item.name}</li>
      {/each}
    </ul>
  {/if}

  <p class="stats muted">{visible.nodes.length} notes · {visible.links.length} links</p>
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
    top: 12px;
    left: 20px;
    right: 128px;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 20px;
    color: var(--muted);
  }
  .search {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .search input {
    width: 144px;
    padding: 0;
    background: none;
    box-shadow: none;
    color: var(--text);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
  }
  .chip {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--accent);
  }
  .corner {
    position: absolute;
    top: 12px;
    right: 48px;
    display: flex;
  }
  .story {
    position: absolute;
    left: 20px;
    bottom: 8px;
    width: min(440px, calc(100% - 200px));
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: var(--soft);
  }
  .story input {
    flex: 1;
    min-width: 48px;
    height: 16px;
    padding: 0;
    appearance: none;
    background: linear-gradient(to right, var(--accent) var(--done), var(--line) var(--done))
      center / 100% 2px no-repeat;
    box-shadow: none;
    cursor: pointer;
  }
  .story input::-webkit-slider-thumb {
    appearance: none;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--accent);
  }
  .day {
    min-width: 88px;
    font-variant-numeric: tabular-nums;
  }
  .legend {
    position: absolute;
    left: 20px;
    bottom: 16px;
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    max-width: 70%;
    font-size: 13px;
    color: var(--muted);
    pointer-events: none;
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  .stats {
    position: absolute;
    right: 20px;
    bottom: 16px;
    font-size: 13px;
    pointer-events: none;
  }
</style>
