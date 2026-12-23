<script lang="ts">
  import { flip } from "svelte/animate";
  import { WIDGETS, widgetType } from "./widgets";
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
  } from "./grid";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { contextMenu } from "../ui/menu.svelte";

  /**
   * One dashboard's grid of widgets. The dashboard tab and a popped-out dashboard
   * window both use it; `onchange` saves the layout.
   */
  let {
    layout,
    editing,
    onchange,
  }: { layout: Layout; editing: boolean; onchange: (next: Layout) => void } = $props();

  let gridEl = $state<HTMLElement>();

  /** The widget being dragged or resized, and where it would land. */
  let drag = $state<{
    id: string;
    mode: "move" | "resize";
    grabX: number;
    grabY: number;
    preview: Placement;
  } | null>(null);

  export function setGrid(cols: number, rows: number) {
    onchange(resizeGrid(layout, cols, rows));
  }

  function add(kind: string) {
    const type = widgetType(kind);
    if (type) onchange(addWidget(layout, kind, ...type.size));
  }

  function pointerCell(event: PointerEvent) {
    const rect = gridEl!.getBoundingClientRect();
    return cellAt(
      event.clientX - rect.left,
      event.clientY - rect.top,
      rect.width,
      rect.height,
      layout,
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
    if (!drag) return;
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
    if (drag) onchange(place(layout, drag.preview));
    drag = null;
  }

  const previewOk = $derived(drag ? fits(layout, drag.preview) : true);
  const area = (p: Placement) => `${p.y + 1} / ${p.x + 1} / span ${p.h} / span ${p.w}`;
</script>

{#if editing}
  <!-- The edit bar: grid size and new widgets. -->
  <div class="edit-bar">
    <label>
      Columns
      <input
        type="number"
        min="1"
        max="24"
        value={layout.cols}
        onchange={(e) => setGrid(+e.currentTarget.value, layout.rows)}
      />
    </label>
    <label>
      Rows
      <input
        type="number"
        min="1"
        max="24"
        value={layout.rows}
        onchange={(e) => setGrid(layout.cols, +e.currentTarget.value)}
      />
    </label>
    <button
      class="ghost"
      onclick={(e) =>
        contextMenu.showBelow(
          e.currentTarget,
          WIDGETS.map((w) => ({ label: w.name, icon: w.icon, run: () => add(w.kind) })),
        )}
    >
      <LucideIcon name="plus" /> Add a widget
    </button>
  </div>
{/if}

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
      class="widget"
      class:lifted={drag?.id === widget.id}
      style:grid-area={area(widget)}
      animate:flip={{ duration: 240 }}
    >
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="title" onpointerdown={(e) => startDrag(e, widget, "move")}>
        <span>{type?.name ?? widget.kind}</span>
        {#if editing}
          <button
            class="ghost icon remove"
            onclick={() => onchange(removeWidget(layout, widget.id))}
            aria-label="Remove widget"
          >
            <LucideIcon name="x" size={14} />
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

{#if editing && !layout.widgets.length}
  <p class="empty muted">Nothing on it yet.</p>
{/if}

<style>
  .edit-bar {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  label {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--muted);
  }
  label input {
    width: 64px;
  }
  /* Rows and columns share the space evenly, so widgets grow with the window. */
  .grid {
    flex: 1;
    display: grid;
    gap: 12px;
    min-height: 0;
    position: relative;
  }
  /* The cells behind the widgets while editing. */
  .guides {
    grid-area: 1 / 1 / -1 / -1;
    display: grid;
    gap: 12px;
    pointer-events: none;
  }
  .slot {
    border-radius: var(--radius);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .widget {
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
    position: relative;
    container-type: inline-size;
    border-radius: var(--radius);
    background: var(--panel);
    box-shadow: 0 0 0 1px var(--line);
    transition:
      box-shadow var(--quick),
      opacity var(--quick),
      transform var(--quick);
  }
  .grid.editing .widget {
    z-index: 1;
  }
  .widget.lifted {
    transform: scale(1.02);
    opacity: 0.85;
    box-shadow: var(--lift);
  }
  .title {
    display: flex;
    align-items: center;
    flex: none;
    height: 36px;
    padding: 4px 8px 0 16px;
    font-size: 13px;
    color: var(--muted);
  }
  .grid.editing .title {
    cursor: grab;
  }
  .remove {
    margin-left: auto;
    width: 24px;
    min-height: 24px;
  }
  .body {
    flex: 1;
    min-height: 0;
    padding: 4px 16px 16px;
    overflow: auto;
  }
  .resize {
    position: absolute;
    right: 6px;
    bottom: 6px;
    width: 14px;
    height: 14px;
    cursor: nwse-resize;
    border: solid var(--accent);
    border-width: 0 2px 2px 0;
    border-radius: 0 0 8px 0;
  }
  .ghost-box {
    z-index: 2;
    border-radius: var(--radius);
    background: var(--accent-bg);
    box-shadow: inset 0 0 0 2px var(--accent);
    pointer-events: none;
  }
  .ghost-box.bad {
    box-shadow: inset 0 0 0 2px var(--danger);
  }
  .empty {
    text-align: center;
  }
</style>
