<script lang="ts">
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { isTauri } from "../fs/tauriStore";
  import { boards } from "../dashboard/boardStore.svelte";
  import DashboardBoard from "../dashboard/DashboardBoard.svelte";
  import { popOut } from "../dashboard/popout";
  import { EMPTY_LAYOUT } from "../dashboard/boards";
  import type { Layout } from "../dashboard/grid";
  import { dialog } from "../ui/dialog.svelte";
  import { contextMenu, type MenuEntry } from "../ui/menu.svelte";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import type { Tab } from "../workspace/panes";
  import { workspace } from "../workspace/workspace.svelte";

  /** A dashboard tab: shows one of your dashboard designs, chosen with the name button. */
  let { tab, col, row, index }: { tab: Tab; col: number; row: number; index: number } = $props();

  let editing = $state(false);
  const board = $derived(boards.list.length ? boards.get(tab.board) : null);

  onMount(() => {
    if (!boards.list.length) void boards.load();
  });

  function show(id: string) {
    editing = false;
    workspace.swapTab(col, row, index, { kind: "dashboard", board: id });
  }

  async function create(copy: boolean) {
    const name = await dialog.prompt({
      title: copy ? "Duplicate dashboard" : "New dashboard",
      confirm: "Create",
      value: copy && board ? `${board.name} copy` : "",
      placeholder: "Kitchen screen",
    });
    if (!name?.trim()) return;
    const id = await boards.create(name, copy ? board?.layout : EMPTY_LAYOUT);
    show(id);
    if (!copy) editing = true;
  }

  async function rename() {
    if (!board) return;
    const name = await dialog.prompt({
      title: "Rename dashboard",
      confirm: "Rename",
      value: board.name,
    });
    if (name?.trim()) await boards.rename(board.id, name);
  }

  async function remove() {
    if (!board) return;
    const sure = await dialog.confirm({
      title: `Delete the "${board.name}" dashboard?`,
      body: "Only the layout goes; your notes and tasks stay.",
      confirm: "Delete",
      danger: true,
    });
    if (!sure) return;
    const gone = board.id;
    await boards.remove(gone);
    if (isTauri()) void invoke("dashboard_window_close", { id: gone }).catch(() => {});
    show(boards.list[0].id);
  }

  /** The name button, or a right-click: switch to another dashboard, or change this one. */
  function boardEntries(): MenuEntry[] {
    if (!board) return [];
    const current = board;
    const others: MenuEntry[] = boards.list.map((b) => ({
      label: b.name,
      icon: b.id === current.id ? "square-check" : "layout-dashboard",
      run: () => show(b.id),
    }));
    const last = boards.list.length === 1;
    const at = boards.list.findIndex((b) => b.id === current.id);
    return [
      ...(last ? [] : others),
      "-",
      { label: "Edit the layout", icon: "pencil", run: () => (editing = true) },
      {
        label: "Open in its own window",
        icon: "external-link",
        run: () => popOut(current.id),
      },
      "-",
      { label: "New dashboard…", icon: "file-plus", run: () => create(false) },
      { label: "Duplicate this one…", icon: "copy-plus", run: () => create(true) },
      { label: "Rename…", icon: "pencil", run: rename },
      ...(at > 0
        ? [{ label: "Move up the list", icon: "arrow-up", run: () => boards.move(current.id, -1) }]
        : []),
      ...(at < boards.list.length - 1
        ? [
            {
              label: "Move down the list",
              icon: "arrow-down",
              run: () => boards.move(current.id, 1),
            },
          ]
        : []),
      ...(last
        ? []
        : [
            "-" as const,
            { label: "Delete dashboard", icon: "trash-2", danger: true, run: remove },
          ]),
    ];
  }

  function save(layout: Layout) {
    if (board) void boards.setLayout(board.id, layout);
  }
</script>

{#if board}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <section class="dashboard" oncontextmenu={(e) => contextMenu.show(e, boardEntries())}>
    <header>
      <button
        class="ghost name"
        title="Switch or manage dashboards"
        onclick={(e) => contextMenu.showBelow(e.currentTarget, boardEntries())}
      >
        <h1>{board.name}</h1>
        <LucideIcon name="chevron-down" />
      </button>
      {#if editing}
        <button class="primary" onclick={() => (editing = false)}>Done</button>
      {/if}
    </header>
    <DashboardBoard layout={board.layout} {editing} onchange={save} />
  </section>
{/if}

<style>
  .dashboard {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 24px 32px 32px;
    gap: 16px;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .name {
    margin-left: -8px;
    padding: 0 8px;
    color: var(--text);
  }
</style>
