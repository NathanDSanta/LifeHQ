<script lang="ts">
  import { slide } from "svelte/transition";
  import { noteIndex } from "../app/noteIndex.svelte";
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";
  import { deleteEntries, moveAll } from "../app/fileActions";
  import { renameVault, vaultMenu } from "../app/menus";
  import { runAction } from "../keys/actions";
  import { keys } from "../keys/keys.svelte";
  import { music } from "../music/player.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { contextMenu } from "../ui/menu.svelte";
  import { ease } from "../ui/motion";
  import { findTasks, groupTasks } from "../vault/tasks";
  import { PAGE_INFO, PAGES } from "../workspace/tabInfo";
  import { workspace } from "../workspace/workspace.svelte";
  import { dragged } from "./drag.svelte";
  import FileTree from "./FileTree.svelte";
  import { clock, phase } from "../timer/timer";
  import { studyTimer } from "../timer/timer.svelte";
  import { selection, topmost } from "./selection.svelte";
  import IconPicker from "./IconPicker.svelte";

  let dropping = $state(false);

  const here = $derived(
    PAGES.findIndex(
      (kind) =>
        kind === (workspace.active?.kind === "project" ? "projects" : workspace.active?.kind),
    ),
  );
  /** Tasks that want doing today: due today or late. */
  const waiting = $derived.by(() => {
    const groups = groupTasks(noteIndex.notes.flatMap(findTasks), new Date());
    return groups.overdue.length + groups.today.length;
  });

  /** Dropping on the empty space below the tree moves it to the top level. */
  function onDrop(event: DragEvent) {
    event.preventDefault();
    dropping = false;
    const from = dragged.path;
    dragged.path = null;
    if (from) void moveAll(selection.with(from), "");
  }

  /** Delete deletes what's picked, or the row you're on; Esc picks nothing. */
  function onKey(event: KeyboardEvent) {
    if (event.key === "Escape" && selection.paths.length) {
      event.stopPropagation();
      return selection.clear();
    }
    if (event.key !== "Delete" || event.ctrlKey || event.altKey) return;
    const row = (event.target as Element).closest<HTMLElement>("[data-path]")?.dataset.path;
    const paths = selection.paths.length ? topmost(selection.paths) : row ? [row] : [];
    if (!paths.length) return;
    event.preventDefault();
    void deleteEntries(paths);
  }

  function onPageMenu(event: MouseEvent, kind: (typeof PAGES)[number]) {
    contextMenu.show(event, [
      { label: "Open in a new tab", icon: "plus", run: () => workspace.open({ kind }) },
      {
        label: "Open to the right",
        icon: "panel-right",
        run: () => workspace.openSplit({ kind }),
      },
    ]);
  }
</script>

<aside transition:slide={{ axis: "x", duration: 240, easing: ease }}>
  <div class="inner">
    <div class="drag" data-tauri-drag-region></div>
    <button class="find" onclick={() => (ui.palette = "")}>
      <LucideIcon name="search" />
      <span>Find or do</span>
      <kbd>{keys.hint("palette.open")}</kbd>
    </button>
    <nav aria-label="Pages">
      <span
        class="pill"
        class:off={here === -1}
        style:transform="translateY({Math.max(here, 0) * 34}px)"
      ></span>
      {#each PAGES as kind, i (kind)}
        <button
          class="ghost item"
          class:on={i === here}
          aria-current={i === here ? "page" : undefined}
          title={keys.hint(`view.${kind}`)}
          onclick={(e) => (e.ctrlKey || e.metaKey ? workspace.open({ kind }) : app.go(kind))}
          oncontextmenu={(e) => onPageMenu(e, kind)}
        >
          <LucideIcon name={PAGE_INFO[kind].icon} />
          <span>{PAGE_INFO[kind].title}</span>
          {#if kind === "tasks" && waiting}
            {#key waiting}<span class="count">{waiting}</span>{/key}
          {/if}
        </button>
      {/each}
    </nav>

    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div
      class="notes"
      class:dropping
      onkeydown={onKey}
      onclick={(e) => !(e.target as Element).closest("[data-path]") && selection.clear()}
      oncontextmenu={(e) => contextMenu.show(e, vaultMenu())}
      ondragover={(e) => dragged.path && (e.preventDefault(), (dropping = true))}
      ondragleave={() => (dropping = false)}
      ondrop={onDrop}
    >
      <div class="head">
        <button class="name" title="Double-click to rename" ondblclick={renameVault}>
          {app.vaultName}
        </button>
        <button
          class="ghost new"
          title="New ({keys.hint('note.new')} for a note)"
          aria-label="New"
          onclick={(e) => contextMenu.showBelow(e.currentTarget, vaultMenu().slice(0, 5))}
        >
          <LucideIcon name="plus" />
        </button>
      </div>
      <FileTree />
    </div>

    <div class="foot">
      <button class="ghost item" data-timer onclick={() => (ui.timer = !ui.timer)}>
        <LucideIcon name="timer" />
        {#if studyTimer.running}
          {@const at = phase(studyTimer.running, studyTimer.now)}
          <span>{at.resting ? "Break" : studyTimer.running.title}</span>
          <span class="count" class:live={studyTimer.running.since !== null}>
            {clock(at.resting ? (at.left ?? 0) : at.worked)}
          </span>
        {:else}<span>Timer</span>{/if}
      </button>
      <button class="ghost item music" data-music onclick={() => (ui.music = !ui.music)}>
        <LucideIcon name="music" />
        <span>{music.title || "Music"}</span>
        {#if music.playing}<i class="bars" aria-label="Playing"><b></b><b></b><b></b></i>{/if}
      </button>
      <button class="ghost item" onclick={() => runAction("view.settings")}>
        <LucideIcon name="settings" />
        <span>Settings</span>
      </button>
    </div>
  </div>
</aside>
<IconPicker />

<style>
  aside {
    flex: none;
    width: 248px;
    background: var(--deep);
    overflow: hidden;
  }
  .inner {
    display: flex;
    flex-direction: column;
    width: 248px;
    height: 100%;
    padding: 0 12px 12px;
  }
  .drag {
    flex: none;
    height: 12px;
  }
  .find {
    flex: none;
    justify-content: flex-start;
    height: 36px;
    padding: 0 10px;
    gap: 10px;
    color: var(--muted);
    background: none;
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .find span {
    flex: 1;
    text-align: left;
  }
  .find kbd {
    padding: 0;
    background: none;
  }
  nav {
    position: relative;
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 2px;
    margin-top: 12px;
  }
  .pill {
    position: absolute;
    inset: 0 0 auto;
    height: 32px;
    border-radius: var(--radius-sm);
    background: var(--panel-2);
    transition:
      transform var(--move),
      opacity var(--quick);
  }
  .pill.off {
    opacity: 0;
  }
  .item {
    position: relative;
    width: 100%;
    height: 32px;
    padding: 0 10px;
    gap: 10px;
    justify-content: flex-start;
  }
  .item.on {
    color: var(--text);
  }
  .item.on:hover {
    background: none;
  }
  .item span:first-of-type {
    flex: 1;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .live {
    color: var(--accent) !important;
  }
  .count {
    font-size: 13px;
    color: var(--muted);
    animation: tick 240ms var(--ease);
  }
  @keyframes tick {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
  }
  .notes {
    flex: 1;
    min-height: 0;
    margin: 16px -4px 8px;
    padding: 0 4px;
    overflow: auto;
    border-radius: var(--radius-sm);
    transition: background-color var(--quick);
  }
  .notes.dropping {
    background: var(--accent-bg);
  }
  .head {
    display: flex;
    align-items: center;
    height: 32px;
  }
  .name {
    flex: 1;
    min-width: 0;
    padding: 0 10px;
    background: none;
    justify-content: flex-start;
    font-size: 13px;
    color: var(--muted);
    cursor: default;
  }
  .name:hover:not(:disabled) {
    background: none;
  }
  .name:active:not(:disabled) {
    transform: none;
  }
  .new {
    width: 28px;
    min-height: 28px;
    padding: 0;
    color: var(--muted);
  }
  .foot {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 2px;
  }
  /* Live state: the only thing in the app that keeps moving. */
  .bars {
    display: flex;
    align-items: flex-end;
    gap: 2px;
    height: 12px;
  }
  .bars b {
    width: 2px;
    height: 100%;
    background: var(--accent);
    transform-origin: bottom;
    animation: bar 900ms ease-in-out infinite alternate;
  }
  .bars b:nth-child(2) {
    animation-delay: -500ms;
  }
  .bars b:nth-child(3) {
    animation-delay: -250ms;
  }
  @keyframes bar {
    from {
      transform: scaleY(0.25);
    }
  }
</style>
