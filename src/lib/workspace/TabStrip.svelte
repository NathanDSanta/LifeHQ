<script lang="ts">
  import Icon from "../ui/Icon.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import { tabMenu } from "../app/menus";
  import { tabIcon, tabLabel } from "./tabInfo";
  import { workspace } from "./workspace.svelte";

  /** The tabs of the focused pane, shown in the top bar. */
  const col = $derived(workspace.layout.focus.col);
  const row = $derived(workspace.layout.focus.row);
  const pane = $derived(workspace.layout.columns[col]?.[row]);

  /** Middle click closes a tab, like in a browser. */
  function onTabMouse(event: MouseEvent, index: number) {
    if (event.button === 1) workspace.closeTabAt(col, row, index);
  }
</script>

<div class="tabs" role="tablist" data-tauri-drag-region>
  {#each pane?.tabs ?? [] as t, i (t.kind + (t.path ?? ""))}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="tab"
      class:active={i === pane.active}
      title={t.path ?? tabLabel(t)}
      oncontextmenu={(e) => contextMenu.show(e, tabMenu(col, row, i, t))}
    >
      <button
        class="ghost name"
        role="tab"
        aria-selected={i === pane.active}
        onclick={() => workspace.selectTab(col, row, i)}
        onauxclick={(e) => onTabMouse(e, i)}
      >
        <Icon name={tabIcon(t)} size={14} />
        <span>{tabLabel(t)}</span>
      </button>
      <button
        class="ghost close"
        aria-label="Close tab"
        onclick={() => workspace.closeTabAt(col, row, i)}
      >
        <Icon name="x" size={12} />
      </button>
    </div>
  {/each}
</div>

<style>
  .tabs {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 0.2rem;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tab {
    display: flex;
    align-items: center;
    flex: 0 1 auto;
    min-width: 4.5rem;
    max-width: 13rem;
    border-radius: 999px;
    color: var(--muted);
  }
  .tab:hover {
    color: var(--text);
  }
  .tab.active {
    background: var(--panel-2);
    color: var(--text);
  }
  .name {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
    padding: 0.3rem 0.2rem 0.3rem 0.65rem;
    font-size: 0.85rem;
    border: none;
    background: transparent;
  }
  .name span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .close {
    display: inline-flex;
    padding: 0.2rem;
    margin-right: 0.3rem;
    border: none;
    opacity: 0;
  }
  .tab:hover .close,
  .tab.active .close {
    opacity: 0.7;
  }
</style>
