<script lang="ts">
  import { onMount } from "svelte";
  import { fade } from "svelte/transition";
  import { app } from "./lib/app/state.svelte";
  import { noteIndex } from "./lib/app/noteIndex.svelte";
  import { createStore } from "./lib/app/backend";
  import { keys } from "./lib/keys/keys.svelte";
  import { ui } from "./lib/app/ui.svelte";
  import KeyHelp from "./lib/keys/KeyHelp.svelte";
  import MusicPopover from "./lib/music/MusicPopover.svelte";
  import Palette from "./lib/palette/Palette.svelte";
  import QuickAdd from "./lib/palette/QuickAdd.svelte";
  import Sidebar from "./lib/sidebar/Sidebar.svelte";
  import { noteIcons } from "./lib/sidebar/icons.svelte";
  import ContextMenu from "./lib/ui/ContextMenu.svelte";
  import Dialog from "./lib/ui/DialogHost.svelte";
  import Notifications from "./lib/ui/Notifications.svelte";
  import Sheet from "./lib/ui/Sheet.svelte";
  import TopBar from "./lib/ui/TopBar.svelte";
  import GraphView from "./lib/views/GraphView.svelte";
  import HobbiesView from "./lib/views/HobbiesView.svelte";
  import SettingsView from "./lib/views/SettingsView.svelte";
  import Workspace from "./lib/workspace/WorkspaceView.svelte";
  import { boards } from "./lib/dashboard/boardStore.svelte";
  import { listenForNavigation } from "./lib/dashboard/remote";
  import { sync } from "./lib/sync/sync.svelte";
  import { onOtherWindowWrote } from "./lib/app/windowWrites";
  import { planner } from "./lib/planner/plannerStore.svelte";
  import { github } from "./lib/github/githubStore.svelte";
  import { localRepos } from "./lib/repos/repoStore.svelte";
  import { studyTimer } from "./lib/timer/timer.svelte";
  import TimerPopover from "./lib/timer/TimerPopover.svelte";
  import TimerPrompt from "./lib/timer/TimerPrompt.svelte";
  import { useStates } from "./lib/projects/states";

  const SHEETS = {
    settings: { label: "Settings", width: 920, height: 680, view: SettingsView },
    hobbies: { label: "Hobbies", width: 880, height: 680, view: HobbiesView },
    graph: { label: "Graph", width: 1280, height: 860, view: GraphView },
    keys: { label: "Keyboard shortcuts", width: 800, height: 680, view: KeyHelp },
  };
  const sheet = $derived(ui.sheet ? SHEETS[ui.sheet] : null);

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
    void localRepos.start();
    void studyTimer.start();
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

{#if ready}
  <div class="shell" in:fade={{ duration: 200 }}>
    {#if app.settings.sidebarOpen}<Sidebar />{/if}
    <main>
      <TopBar />
      <div class="body"><Workspace /></div>
    </main>
  </div>
  {#if sheet}
    {#key sheet}
      <Sheet
        label={sheet.label}
        width={sheet.width}
        height={sheet.height}
        onclose={() => (ui.sheet = null)}
      >
        <sheet.view />
      </Sheet>
    {/key}
  {/if}
  {#if ui.music}<MusicPopover />{/if}
  {#if ui.timer}<TimerPopover />{/if}
  <TimerPrompt />
  {#if ui.palette !== null}{#key ui.palette}<Palette />{/key}{/if}
  {#if ui.quickAdd !== null}{#key ui.quickAdd}<QuickAdd />{/key}{/if}
  <Notifications />
  <ContextMenu />
  <Dialog />
{/if}

<style>
  .shell {
    display: flex;
    height: 100vh;
  }
  main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .body {
    flex: 1;
    min-height: 0;
  }
</style>
