<script lang="ts">
  import { app } from "../app/state.svelte";
  import { isTauri } from "../fs/tauriStore";
  import { runAction } from "../keys/actions";
  import { keys } from "../keys/keys.svelte";
  import TabStrip from "../workspace/TabStrip.svelte";
  import { workspace } from "../workspace/workspace.svelte";
  import { ui } from "../app/ui.svelte";
  import { clock, phase } from "../timer/timer";
  import { studyTimer } from "../timer/timer.svelte";
  import LucideIcon from "./icons/LucideIcon.svelte";
  import WindowControls from "./WindowControls.svelte";
</script>

<!-- A strip to drag the window by. Back and Forward show once there is somewhere to go. -->
<header data-tauri-drag-region>
  {#if !app.settings.sidebarOpen}
    <button
      class="ghost icon"
      title="Show the sidebar ({keys.hint('sidebar.toggle')})"
      onclick={() => runAction("sidebar.toggle")}
    >
      <LucideIcon name="panel-left" />
    </button>
    {#if studyTimer.running}
      <button class="ghost" data-timer onclick={() => (ui.timer = true)}>
        <LucideIcon name="timer" />
        {clock(phase(studyTimer.running, studyTimer.now).worked)}
      </button>
    {/if}
  {/if}
  {#if workspace.canGoBack || workspace.canGoForward}
    <button
      class="ghost icon"
      title="Back ({keys.hint('nav.back')})"
      disabled={!workspace.canGoBack}
      onclick={() => workspace.travel(-1)}
    >
      <LucideIcon name="arrow-left" />
    </button>
    <button
      class="ghost icon"
      title="Forward ({keys.hint('nav.forward')})"
      disabled={!workspace.canGoForward}
      onclick={() => workspace.travel(1)}
    >
      <LucideIcon name="arrow-right" />
    </button>
  {/if}
  <TabStrip />
  {#if isTauri()}<WindowControls />{/if}
</header>

<style>
  header {
    display: flex;
    align-items: center;
    flex: none;
    gap: 2px;
    height: 44px;
    padding: 0 8px;
  }
  .icon {
    color: var(--muted);
  }
</style>
