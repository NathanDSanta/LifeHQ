<script lang="ts">
  import { onMount } from "svelte";
  import { fade } from "svelte/transition";
  import { app } from "./lib/app/state.svelte";
  import { noteIndex } from "./lib/app/noteIndex.svelte";
  import { createStore } from "./lib/app/backend";
  import { keys } from "./lib/keys/keys.svelte";
  import TopBar from "./lib/ui/TopBar.svelte";
  import Sidebar from "./lib/sidebar/Sidebar.svelte";
  import Workspace from "./lib/workspace/WorkspaceView.svelte";
  import Cmdline from "./lib/cmdline/CmdlineBar.svelte";
  import Notifications from "./lib/cmdline/Notifications.svelte";
  import WhichKey from "./lib/keys/WhichKey.svelte";
  import KeyHelp from "./lib/keys/KeyHelp.svelte";
  import { noteIcons } from "./lib/sidebar/icons.svelte";
  import ContextMenu from "./lib/ui/ContextMenu.svelte";
  import Dialog from "./lib/ui/DialogHost.svelte";
  import SettingsModal from "./lib/views/SettingsModal.svelte";
  import { boards } from "./lib/dashboard/boardStore.svelte";
  import { listenForNavigation } from "./lib/dashboard/remote";
  import { sync } from "./lib/sync/sync.svelte";
  import { onOtherWindowWrote } from "./lib/app/windowWrites";
  import { planner } from "./lib/planner/plannerStore.svelte";
  import { github } from "./lib/github/githubStore.svelte";
  import { useStates } from "./lib/projects/states";

  let ready = $state(false);

  onMount(async () => {
    await app.init(await createStore());
    await noteIndex.reload();
    await noteIcons.load();
    await boards.load();
    void boards.watch();
    void listenForNavigation();
    void sync.watch();
    void onOtherWindowWrote(() => app.changed());
    void planner.start();
    void github.start();
    ready = true;
  });

  $effect(() => {
    document.documentElement.dataset.theme = app.settings.theme;
  });

  $effect(() => {
    if (ready) document.title = `${app.vaultName} · LifeHQ`;
  });

  // Task states (Settings → GitHub) for the editor and boards.
  $effect(() => useStates(app.settings.github.states));
  // Notes changed: pull requests and commits link to the tasks as they are now.
  $effect(() => {
    void noteIndex.notes;
    github.relink();
  });

  // Notes or planner settings changed: plan the week again (a few seconds later, once).
  $effect(() => {
    void noteIndex.notes;
    void JSON.stringify(app.settings.planner);
    planner.soon();
  });

  // Anything that writes to the vault bumps the revision; keep search, links and widgets in step.
  $effect(() => {
    if (app.revision) void noteIndex.reload();
  });
</script>

<svelte:window onkeydowncapture={keys.handle} />

{#if !ready}
  <main class="splash" out:fade={{ duration: 160 }}>
    <img src="/logo.svg" alt="" width="96" height="96" />
    <p class="muted">Opening your vault…</p>
  </main>
{:else if app.settings.mode === "hub"}
  <!-- Loaded on demand: the 3D hub lives in its own chunk with Three.js. -->
  {#await import("./lib/hub/HubView.svelte") then { default: HubView }}
    <div class="full" in:fade={{ duration: 240 }}><HubView /></div>
  {/await}
{:else}
  <div class="shell" in:fade={{ duration: 240 }}>
    <TopBar />
    <div class="body">
      {#if app.settings.sidebarOpen}<Sidebar />{/if}
      <main><Workspace /></main>
    </div>
  </div>
  <Cmdline />
  <WhichKey />
  <KeyHelp />
  <SettingsModal />
  <Notifications />
  <ContextMenu />
  <Dialog />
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
    flex-direction: column;
  }
  .body {
    flex: 1;
    min-height: 0;
    display: flex;
  }
  main {
    flex: 1;
    min-width: 0;
    padding: 0 0.5rem 0.5rem 0;
  }
</style>
