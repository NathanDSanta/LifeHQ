<script lang="ts">
  import { onMount } from "svelte";
  import { fade } from "svelte/transition";
  import { app } from "./lib/app/state.svelte";
  import { noteIndex } from "./lib/app/noteIndex.svelte";
  import { createStore } from "./lib/app/backend";
  import Sidebar from "./lib/ui/Sidebar.svelte";
  import DashboardView from "./lib/views/DashboardView.svelte";
  import DiaryView from "./lib/views/DiaryView.svelte";
  import NotesView from "./lib/views/NotesView.svelte";
  import TasksView from "./lib/views/TasksView.svelte";
  import MusicView from "./lib/views/MusicView.svelte";
  import SettingsView from "./lib/views/SettingsView.svelte";
  import HubView from "./lib/hub/HubView.svelte";

  let ready = $state(false);

  onMount(async () => {
    await app.init(await createStore());
    await noteIndex.reload();
    ready = true;
  });

  $effect(() => {
    document.documentElement.dataset.theme = app.settings.theme;
  });

  const VIEWS = {
    dashboard: DashboardView,
    diary: DiaryView,
    notes: NotesView,
    tasks: TasksView,
    music: MusicView,
    settings: SettingsView,
  };
  const View = $derived(VIEWS[app.view]);
</script>

{#if !ready}
  <main class="splash" out:fade={{ duration: 160 }}>
    <img src="/logo.svg" alt="" width="96" height="96" />
    <p class="muted">Opening your vault…</p>
  </main>
{:else if app.settings.mode === "hub"}
  <div class="full" in:fade={{ duration: 240 }}><HubView /></div>
{:else}
  <div class="shell" in:fade={{ duration: 240 }}>
    <Sidebar />
    <main>
      {#key app.view}
        <div class="view" in:fade={{ duration: 160 }}><View /></div>
      {/key}
    </main>
  </div>
{/if}

<style>
  .splash {
    display: grid;
    place-items: center;
    align-content: center;
    gap: 0.5rem;
    height: 100vh;
  }
  .full,
  .shell {
    height: 100vh;
  }
  .shell {
    display: flex;
  }
  main {
    flex: 1;
    min-width: 0;
    position: relative;
  }
  .view {
    position: absolute;
    inset: 0;
  }
</style>
