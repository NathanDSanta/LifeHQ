<script lang="ts">
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { listen } from "@tauri-apps/api/event";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { createStore } from "./lib/app/backend";
  import { app } from "./lib/app/state.svelte";
  import { noteIndex } from "./lib/app/noteIndex.svelte";
  import { onSettingsChanged } from "./lib/app/settingsSync";
  import { onOtherWindowWrote } from "./lib/app/windowWrites";
  import { boards, BOARDS_PATH } from "./lib/dashboard/boardStore.svelte";
  import DashboardBoard from "./lib/dashboard/DashboardBoard.svelte";
  import { windowTitle } from "./lib/dashboard/popout";
  import { sendToMain } from "./lib/dashboard/remote";
  import type { Layout } from "./lib/dashboard/grid";
  import { noteIcons } from "./lib/sidebar/icons.svelte";
  import { isTauri } from "./lib/fs/tauriStore";
  import Notifications from "./lib/cmdline/Notifications.svelte";
  import { notify } from "./lib/cmdline/notify.svelte";
  import ContextMenu from "./lib/ui/ContextMenu.svelte";
  import Dialog from "./lib/ui/DialogHost.svelte";
  import { contextMenu, type MenuEntry } from "./lib/ui/menu.svelte";
  import { dialog } from "./lib/ui/dialog.svelte";
  import LucideIcon from "./lib/ui/icons/LucideIcon.svelte";

  /**
   * One dashboard in its own window (?view=dashboard&id=…), made to sit fullscreen on
   * another screen. The controls hide when the mouse rests; links open in the main window.
   */
  const id = new URLSearchParams(location.search).get("id") ?? "";
  const desktop = isTauri();

  let ready = $state(false);
  let editing = $state(false);
  let fullscreen = $state(false);
  let awake = $state(true);
  let hovering = $state(false);
  let idleTimer: ReturnType<typeof setTimeout> | undefined;

  const board = $derived(ready ? boards.get(id) : null);
  const showControls = $derived(awake || hovering || editing || !!contextMenu.current);

  onMount(() => {
    let stops: (() => void)[] = [];
    const start = async () => {
      await app.init(await createStore());
      app.forward = (request) => void sendToMain(request);
      await noteIndex.reload();
      await noteIcons.load();
      await boards.load();
      void boards.watch();
      stops = [
        await onSettingsChanged((next) => (app.settings = next)),
        await onOtherWindowWrote(() => app.changed()),
      ];
      if (desktop) {
        // Sync brought another device's changes.
        stops.push(
          await listen<string[]>("lifehq://vault-changed", ({ payload }) => {
            if (payload.includes(BOARDS_PATH)) void boards.load();
            app.changed();
          }),
        );
      }
      await readFullscreen();
      ready = true;
      wake();
    };
    start();
    return () => stops.forEach((stop) => stop());
  });

  $effect(() => {
    document.documentElement.dataset.theme = app.settings.theme;
  });

  // A note written here or in another window: widgets show it.
  $effect(() => {
    if (app.revision) void noteIndex.reload();
  });

  // Renamed in another window: so is this one. Deleted: this window goes too.
  $effect(() => {
    if (!board) return;
    const title = windowTitle(board.name);
    document.title = title;
    if (desktop)
      void getCurrentWindow()
        .setTitle(title)
        .catch(() => {});
  });
  $effect(() => {
    if (ready && desktop && !boards.list.some((b) => b.id === id)) {
      void invoke("dashboard_window_close", { id });
    }
  });

  /** Shows the controls and the pointer; they hide again after a few still seconds. */
  function wake(event?: PointerEvent) {
    hovering = !!(event?.target as Element | null)?.closest?.("header");
    awake = true;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => (awake = false), 2500);
  }

  /** The window manager can make the window fullscreen too (niri's Mod+Shift+F). */
  async function readFullscreen() {
    if (desktop) fullscreen = (await invoke<Screens>("dashboard_window_screens")).fullscreen;
  }

  async function toggleFullscreen(on?: boolean) {
    if (!desktop) return notify.show("Fullscreen windows are in the desktop app", "warn");
    fullscreen = await invoke<boolean>("dashboard_window_fullscreen", { on: on ?? null });
  }

  interface Screens {
    canPlace: boolean;
    fullscreen: boolean;
    screens: { name: string; width: number; height: number; current: boolean }[];
  }

  /** Lists the screens to move to; on Wayland the window manager decides, so say how. */
  async function screenMenu(event: MouseEvent) {
    if (!desktop) return notify.show("Moving windows is in the desktop app", "warn");
    const anchor = event.currentTarget as Element;
    const { canPlace, screens } = await invoke<Screens>("dashboard_window_screens");
    if (!canPlace) {
      await dialog.confirm({
        title: "Your desktop places the windows",
        body:
          "On Wayland, LifeHQ can't move its own windows. Drag this one to the other screen, " +
          "then press F11: it opens there, fullscreen, next time if your window manager " +
          "remembers it. To pin it to a screen, add a window rule (see the wiki).",
        code: `match title="^${board?.name ?? ""} · LifeHQ dashboard$"`,
        confirm: "OK",
      });
      return;
    }
    const entries: MenuEntry[] = screens.map((s, index) => ({
      label: s.name,
      hint: `${s.width}×${s.height}`,
      icon: s.current ? "square-check" : "monitor",
      run: () =>
        invoke("dashboard_window_place", { screen: index }).catch((e) =>
          notify.show(String(e), "error"),
        ),
    }));
    contextMenu.showBelow(anchor, entries);
  }

  function save(layout: Layout) {
    if (board) void boards.setLayout(board.id, layout);
  }

  function keydown(event: KeyboardEvent) {
    if (dialog.current || contextMenu.current) return;
    const typing = (event.target as HTMLElement | null)?.closest(
      "input, textarea, [contenteditable]",
    );
    if (event.key === "F11") {
      event.preventDefault();
      void toggleFullscreen();
    } else if (event.key === "Escape" && editing) {
      editing = false;
    } else if (event.key === "Escape" && fullscreen) {
      void toggleFullscreen(false);
    } else if (event.key === "e" && !typing && !event.ctrlKey && !event.altKey && !event.metaKey) {
      editing = !editing;
    }
  }
</script>

<svelte:window
  onkeydown={keydown}
  onpointermove={wake}
  onpointerdown={wake}
  onresize={() => void readFullscreen()}
/>

<main class="popout" class:sleepy={!showControls}>
  {#if board}
    <header class:hidden={!showControls}>
      <h1>{board.name}</h1>
      <span class="spacer"></span>
      {#if editing}
        <button class="primary" onclick={() => (editing = false)}>Done</button>
      {:else}
        <button title="Edit this dashboard (E)" onclick={() => (editing = true)}>
          <LucideIcon name="pencil" size={15} /> Edit
        </button>
      {/if}
      <button title="Move to another screen" onclick={screenMenu}>
        <LucideIcon name="monitor" size={15} /> Screen
      </button>
      <button
        title={fullscreen ? "Leave fullscreen (F11 or Esc)" : "Fullscreen (F11)"}
        onclick={() => toggleFullscreen()}
      >
        <LucideIcon name={fullscreen ? "minimize" : "maximize"} size={15} />
        {fullscreen ? "Exit fullscreen" : "Fullscreen"}
      </button>
      <button
        class="icon"
        title="Bring the LifeHQ window forward"
        onclick={() => desktop && invoke("main_focus")}
      >
        <LucideIcon name="app-window" size={16} />
      </button>
      <button
        class="icon"
        title="Close this window"
        onclick={() => desktop && getCurrentWindow().close()}
      >
        <LucideIcon name="x" size={16} />
      </button>
    </header>
    <section class="board" class:editing>
      <DashboardBoard layout={board.layout} {editing} onchange={save} />
    </section>
  {/if}
</main>

<Notifications />
<ContextMenu />
<Dialog />

<style>
  .popout {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    padding: 1rem 1.25rem 1.25rem;
    background: var(--bg);
  }
  .popout.sleepy {
    cursor: none;
  }
  header {
    position: absolute;
    top: 0.6rem;
    left: 0.75rem;
    right: 0.75rem;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.45rem 0.6rem 0.45rem 0.9rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--panel) 88%, transparent);
    backdrop-filter: blur(8px);
    box-shadow: var(--shadow);
    transition:
      opacity var(--quick),
      transform var(--quick);
  }
  header.hidden {
    opacity: 0;
    transform: translateY(-0.4rem);
    pointer-events: none;
  }
  header button {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  header .icon {
    padding: 0.3rem;
  }
  h1 {
    margin: 0;
    font-size: 1.05rem;
  }
  .spacer {
    flex: 1;
  }
  .board {
    flex: 1;
    transition: padding-top var(--quick);
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  /* While editing, the controls stay up: keep the edit bar below them. */
  .board.editing {
    padding-top: 3.4rem;
  }
</style>
