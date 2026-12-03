<script lang="ts">
  import { onMount } from "svelte";
  import { flip } from "svelte/animate";
  import { app } from "../app/state.svelte";
  import { WIDGETS, widgetType } from "../dashboard/widgets";
  import {
    addWidget,
    cellAt,
    clamp,
    fits,
    place,
    removeWidget,
    resizeGrid,
    type Layout,
    type Placement,
  } from "../dashboard/grid";
  import { loadLayout, saveLayout } from "../dashboard/layoutStore";
  import Icon from "../ui/Icon.svelte";

  let layout = $state<Layout | null>(null);
  let editing = $state(false);
  let picking = $state(false);
  let gridEl = $state<HTMLElement>();

  /** The widget being dragged or resized, and where it would land. */
  let drag = $state<{
    id: string;
    mode: "move" | "resize";
    grabX: number;
    grabY: number;
    preview: Placement;
  } | null>(null);

  onMount(async () => {
    layout = await loadLayout(app.fileStore);
  });

  function commit(next: Layout) {
    layout = next;
    saveLayout(app.fileStore, next);
  }

  function setGrid(cols: number, rows: number) {
    if (layout) commit(resizeGrid(layout, cols, rows));
  }

  function add(kind: string) {
    const type = widgetType(kind);
    if (layout && type) commit(addWidget(layout, kind, ...type.size));
    picking = false;
  }

  function pointerCell(event: PointerEvent) {
    const rect = gridEl!.getBoundingClientRect();
    return cellAt(
      event.clientX - rect.left,
      event.clientY - rect.top,
      rect.width,
      rect.height,
      layout!,
    );
  }

  function startDrag(event: PointerEvent, widget: Placement, mode: "move" | "resize") {
    if (!editing) return;
    event.preventDefault();
    const cell = pointerCell(event);
    drag = {
      id: widget.id,
      mode,
      grabX: cell.x - widget.x,
      grabY: cell.y - widget.y,
      preview: widget,
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", endDrag, { once: true });
  }

  function onMove(event: PointerEvent) {
    if (!drag || !layout) return;
    const cell = pointerCell(event);
    const widget = layout.widgets.find((w) => w.id === drag!.id)!;
    const next =
      drag.mode === "move"
        ? { ...widget, x: cell.x - drag.grabX, y: cell.y - drag.grabY }
        : { ...widget, w: cell.x - widget.x + 1, h: cell.y - widget.y + 1 };
    drag.preview = clamp(next, layout.cols, layout.rows);
  }

  function endDrag() {
    window.removeEventListener("pointermove", onMove);
    if (drag && layout) commit(place(layout, drag.preview));
    drag = null;
  }

  const previewOk = $derived(drag && layout ? fits(layout, drag.preview) : true);
  const area = (p: Placement) => `${p.y + 1} / ${p.x + 1} / span ${p.h} / span ${p.w}`;
</script>

{#if layout}
  <section class="dashboard">
    <header>
      <h1>Dashboard</h1>
      {#if editing}
        <label>
          Columns <input
            type="number"
            min="1"
            max="24"
            value={layout.cols}
            onchange={(e) => setGrid(+e.currentTarget.value, layout!.rows)}
          />
        </label>
        <label>
          Rows <input
            type="number"
            min="1"
            max="24"
            value={layout.rows}
            onchange={(e) => setGrid(layout!.cols, +e.currentTarget.value)}
          />
        </label>
        <div class="picker">
          <button onclick={() => (picking = !picking)}>
            <Icon name="plus" size={16} /> Add widget
          </button>
          {#if picking}
            <div class="menu card">
              {#each WIDGETS as type (type.kind)}
                <button class="ghost" onclick={() => add(type.kind)}>
                  <Icon name={type.icon} size={16} />
                  {type.name}
                </button>
              {/each}
            </div>
          {/if}
        </div>
        <button class="primary" onclick={() => (editing = false)}>Done</button>
      {:else}
        <button onclick={() => (editing = true)}><Icon name="edit" size={16} /> Edit</button>
      {/if}
    </header>

    <div
      class="grid"
      class:editing
      bind:this={gridEl}
      style:grid-template-columns="repeat({layout.cols}, 1fr)"
      style:grid-template-rows="repeat({layout.rows}, 1fr)"
    >
      {#if editing}
        <div
          class="guides"
          style:grid-template-columns="repeat({layout.cols}, 1fr)"
          style:grid-template-rows="repeat({layout.rows}, 1fr)"
        >
          {#each Array(layout.cols * layout.rows) as _, i (i)}<div class="slot"></div>{/each}
        </div>
      {/if}

      {#each layout.widgets as widget (widget.id)}
        {@const type = widgetType(widget.kind)}
        <article
          class="widget card"
          class:lifted={drag?.id === widget.id}
          style:grid-area={area(widget)}
          animate:flip={{ duration: 240 }}
        >
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="title" onpointerdown={(e) => startDrag(e, widget, "move")}>
            <Icon name={type?.icon ?? "file"} size={14} />
            <span>{type?.name ?? widget.kind}</span>
            {#if editing}
              <button
                class="ghost remove"
                onclick={() => commit(removeWidget(layout!, widget.id))}
                aria-label="Remove widget"
              >
                <Icon name="x" size={14} />
              </button>
            {/if}
          </div>
          <div class="body">
            {#if type}<type.component />{/if}
          </div>
          {#if editing}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="resize" onpointerdown={(e) => startDrag(e, widget, "resize")}></div>
          {/if}
        </article>
      {/each}

      {#if drag}
        <div class="ghost-box" class:bad={!previewOk} style:grid-area={area(drag.preview)}></div>
      {/if}
    </div>
  </section>
{/if}

<style>
  .dashboard {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 1.25rem 1.5rem 1.5rem;
    gap: 1rem;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }
  header button {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  h1 {
    font-size: 1.4rem;
    margin: 0 auto 0 0;
  }
  label {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    color: var(--muted);
  }
  label input {
    width: 4rem;
  }
  .picker {
    position: relative;
  }
  .menu {
    position: absolute;
    right: 0;
    top: 2.6rem;
    z-index: 10;
    display: flex;
    flex-direction: column;
    padding: 0.3rem;
    min-width: 12rem;
  }
  .menu button {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-start;
  }
  /* Rows and columns share the window evenly, so widgets grow with it. */
  .grid {
    flex: 1;
    display: grid;
    gap: 0.9rem;
    min-height: 0;
    position: relative;
  }
  /* Dashed cells behind the widgets while editing. */
  .guides {
    grid-area: 1 / 1 / -1 / -1;
    display: grid;
    gap: 0.9rem;
    pointer-events: none;
  }
  .slot {
    border: 1px dashed var(--line);
    border-radius: var(--radius);
  }
  .widget {
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
    position: relative;
    container-type: inline-size;
    transition:
      box-shadow var(--quick),
      transform var(--quick);
  }
  .grid.editing .widget {
    z-index: 1;
  }
  .widget.lifted {
    transform: rotate(-1deg) scale(1.02);
    opacity: 0.85;
  }
  .title {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.55rem 0.8rem 0;
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .grid.editing .title {
    cursor: grab;
  }
  .remove {
    margin-left: auto;
    padding: 0.1rem;
  }
  .body {
    flex: 1;
    min-height: 0;
    padding: 0.5rem 0.8rem 0.8rem;
    overflow: auto;
  }
  .resize {
    position: absolute;
    right: 4px;
    bottom: 4px;
    width: 16px;
    height: 16px;
    cursor: nwse-resize;
    border-right: 3px solid var(--accent);
    border-bottom: 3px solid var(--accent);
    border-radius: 0 0 6px 0;
  }
  .ghost-box {
    z-index: 2;
    border: 2px solid var(--accent-2);
    background: color-mix(in srgb, var(--accent-2) 12%, transparent);
    border-radius: var(--radius);
    pointer-events: none;
  }
  .ghost-box.bad {
    border-color: var(--danger);
    background: color-mix(in srgb, var(--danger) 12%, transparent);
  }
</style>
