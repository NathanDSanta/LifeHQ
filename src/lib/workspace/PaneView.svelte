<script lang="ts">
  import { noteTitle } from "../fs/path";
  import NotePane from "../notes/NotePane.svelte";
  import Icon from "../ui/Icon.svelte";
  import DashboardView from "../views/DashboardView.svelte";
  import MusicView from "../views/MusicView.svelte";
  import SettingsView from "../views/SettingsView.svelte";
  import TasksView from "../views/TasksView.svelte";
  import type { Pane, Tab, TabKind } from "./panes";

  type PageKind = Exclude<TabKind, "note">;
  import { workspace } from "./workspace.svelte";

  let { pane, col, row, focused }: { pane: Pane; col: number; row: number; focused: boolean } =
    $props();

  const PAGES = {
    dashboard: { view: DashboardView, title: "Dashboard", icon: "dashboard" },
    tasks: { view: TasksView, title: "Tasks", icon: "tasks" },
    music: { view: MusicView, title: "Music", icon: "music" },
    settings: { view: SettingsView, title: "Settings", icon: "settings" },
  };

  const tab = $derived(pane.tabs[pane.active]);

  function label(t: Tab): string {
    return t.kind === "note" ? noteTitle(t.path ?? "") : PAGES[t.kind].title;
  }

  function icon(t: Tab): string {
    if (t.kind !== "note") return PAGES[t.kind].icon;
    return t.path?.startsWith("Diary/") ? "diary" : "file";
  }

  // A page without a note takes the keys: leave any note editor so j, k and <Space> reach the app.
  $effect(() => {
    if (!focused || tab?.kind === "note") return;
    const el = document.activeElement as HTMLElement | null;
    if (el?.closest(".cm-editor")) el.blur();
  });

  /** Middle click closes a tab, like in a browser. */
  function onTabMouse(event: MouseEvent, index: number) {
    if (event.button === 1) workspace.closeTabAt(col, row, index);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<section class="pane" class:focused onmousedown={() => workspace.focus(col, row)}>
  <div class="tabs" role="tablist">
    {#each pane.tabs as t, i (t.kind + (t.path ?? ""))}
      <div class="tab" class:active={i === pane.active} title={t.path ?? label(t)}>
        <button
          class="ghost name"
          role="tab"
          aria-selected={i === pane.active}
          onclick={() => workspace.selectTab(col, row, i)}
          onauxclick={(e) => onTabMouse(e, i)}
        >
          <Icon name={icon(t)} size={14} />
          <span>{label(t)}</span>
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
  <div class="content">
    {#if tab?.kind === "note" && tab.path}
      {#key tab.path}<NotePane path={tab.path} {focused} />{/key}
    {:else if tab}
      {@const Page = PAGES[tab.kind as PageKind].view}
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
    background: var(--bg);
    border: 1px solid transparent;
  }
  .pane.focused {
    border-color: color-mix(in srgb, var(--accent) 35%, transparent);
  }
  .tabs {
    display: flex;
    gap: 2px;
    padding: 0.3rem 0.4rem 0;
    background: var(--panel);
    border-bottom: 1px solid var(--line);
    overflow-x: auto;
    flex: 0 0 auto;
    scrollbar-width: none;
  }
  .tab {
    display: flex;
    align-items: center;
    border-radius: var(--radius-sm) var(--radius-sm) 0 0;
    color: var(--muted);
    max-width: 14rem;
  }
  .tab.active {
    background: var(--bg);
    color: var(--text);
    box-shadow: inset 0 2px 0 var(--accent);
  }
  .pane:not(.focused) .tab.active {
    box-shadow: inset 0 2px 0 var(--line);
  }
  .name {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.35rem 0.3rem 0.35rem 0.6rem;
    min-width: 0;
    font-size: 0.85rem;
    border-radius: 0;
  }
  .name span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .close {
    padding: 0.2rem;
    margin-right: 0.25rem;
    opacity: 0;
    display: inline-flex;
  }
  .tab:hover .close,
  .tab.active .close {
    opacity: 0.7;
  }
  .content {
    flex: 1;
    min-height: 0;
    position: relative;
  }
</style>
