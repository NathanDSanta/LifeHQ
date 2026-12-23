<script lang="ts">
  import { flip } from "svelte/animate";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { grow } from "../ui/motion";
  import { contextMenu } from "../ui/menu.svelte";
  import { tabMenu } from "../app/menus";
  import { tabLabel } from "./tabInfo";
  import { workspace } from "./workspace.svelte";

  /** The tabs of the focused pane. With just one there is nothing to choose, so nothing shows. */
  const col = $derived(workspace.layout.focus.col);
  const row = $derived(workspace.layout.focus.row);
  const pane = $derived(workspace.layout.columns[col]?.[row]);

  /** Middle click closes a tab, like in a browser. */
  function onTabMouse(event: MouseEvent, index: number) {
    if (event.button === 1) workspace.closeTabAt(col, row, index);
  }
</script>

<div class="tabs" role="tablist" data-tauri-drag-region>
  {#if (pane?.tabs.length ?? 0) > 1}
    {#each pane.tabs as t, i (t.kind + (t.path ?? t.repo ?? ""))}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        class="tab"
        class:active={i === pane.active}
        title={t.path ?? tabLabel(t)}
        oncontextmenu={(e) => contextMenu.show(e, tabMenu(col, row, i, t))}
        in:grow
        animate:flip={{ duration: 200 }}
      >
        <button
          class="ghost name"
          role="tab"
          aria-selected={i === pane.active}
          onclick={() => workspace.selectTab(col, row, i)}
          onauxclick={(e) => onTabMouse(e, i)}
        >
          {tabLabel(t)}
        </button>
        <button
          class="ghost close"
          aria-label="Close tab"
          onclick={() => workspace.closeTabAt(col, row, i)}
        >
          <LucideIcon name="x" size={12} />
        </button>
      </div>
    {/each}
  {/if}
</div>

<style>
  .tabs {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 2px;
    padding-left: 8px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tab {
    position: relative;
    display: flex;
    flex: 0 1 auto;
    min-width: 72px;
    max-width: 200px;
    border-radius: var(--radius-sm);
    transition: background-color var(--quick);
  }
  .tab.active {
    background: var(--panel-2);
  }
  .name {
    display: block;
    width: 100%;
    padding: 0 28px 0 12px;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--muted);
  }
  .tab.active .name {
    color: var(--text);
  }
  .close {
    position: absolute;
    right: 4px;
    top: 6px;
    width: 20px;
    min-height: 20px;
    padding: 0;
    border-radius: 5px;
    opacity: 0;
  }
  .tab:hover .close,
  .close:focus-visible {
    opacity: 1;
  }
</style>
