<script lang="ts">
  import { onMount } from "svelte";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import LucideIcon from "./icons/LucideIcon.svelte";

  /** Our own minimize, maximize and close, so the title bar sits flush with the app. */
  const win = getCurrentWindow();
  let maximized = $state(false);

  onMount(() => {
    const sync = async () => (maximized = await win.isMaximized());
    void sync();
    const off = win.onResized(sync);
    return () => void off.then((stop) => stop());
  });
</script>

<div class="controls">
  <button class="ghost icon" title="Minimize" onclick={() => win.minimize()}>
    <LucideIcon name="minus" size={14} />
  </button>
  <button
    class="ghost icon"
    title={maximized ? "Restore" : "Maximize"}
    onclick={() => win.toggleMaximize()}
  >
    <LucideIcon name={maximized ? "layers" : "square"} size={12} />
  </button>
  <button class="ghost icon close" title="Close" onclick={() => win.close()}>
    <LucideIcon name="x" size={14} />
  </button>
</div>

<style>
  .controls {
    display: flex;
    margin-left: auto;
  }
  .close:hover:not(:disabled) {
    color: #fff;
    background: #c4323a;
  }
</style>
