<script lang="ts">
  import { onMount } from "svelte";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import Icon from "./Icon.svelte";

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
  <button class="ghost" title="Minimize" onclick={() => win.minimize()}>
    <Icon name="minimize" size={14} />
  </button>
  <button
    class="ghost"
    title={maximized ? "Restore" : "Maximize"}
    onclick={() => win.toggleMaximize()}
  >
    <Icon name={maximized ? "restore" : "maximize"} size={13} />
  </button>
  <button class="ghost close" title="Close" onclick={() => win.close()}>
    <Icon name="x" size={14} />
  </button>
</div>

<style>
  .controls {
    display: flex;
    align-items: center;
    gap: 0.15rem;
    margin-left: 0.4rem;
  }
  button {
    display: inline-flex;
    padding: 0.45rem;
    border: none;
    border-radius: 999px;
    color: var(--muted);
  }
  button:hover {
    color: var(--text);
    background: var(--panel-2);
  }
  .close:hover {
    color: #fff;
    background: var(--danger);
  }
</style>
