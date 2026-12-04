<script lang="ts">
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { CompanionScene } from "./lib/hub/companion";
  import { createStore } from "./lib/app/backend";
  import { app } from "./lib/app/state.svelte";
  import { skinById } from "./lib/hub/skins";

  let container = $state<HTMLElement>();

  onMount(() => {
    document.body.classList.add("transparent");
    let scene: CompanionScene | null = null;
    createStore()
      .then((store) => app.init(store))
      .then(
        () => (scene = new CompanionScene(container!, skinById(app.settings.hubSkin).character)),
      );
    return () => scene?.dispose();
  });

  /** Drag the companion anywhere on the desktop. */
  function drag(event: PointerEvent) {
    if (event.button === 0) getCurrentWindow().startDragging();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="companion" bind:this={container} onpointerdown={drag}>
  <div class="bar">
    <button onclick={() => invoke("youtube_open").catch(() => {})} title="Music">♫</button>
    <button onclick={() => getCurrentWindow().hide()} title="Hide">×</button>
  </div>
</div>

<style>
  .companion {
    position: fixed;
    inset: 0;
    cursor: grab;
  }
  .companion :global(canvas) {
    width: 100%;
    height: 100%;
  }
  .bar {
    position: absolute;
    top: 0.4rem;
    right: 0.4rem;
    display: flex;
    gap: 0.3rem;
    opacity: 0;
    transition: opacity var(--quick);
  }
  .companion:hover .bar {
    opacity: 1;
  }
  .bar button {
    padding: 0.1rem 0.5rem;
    background: rgb(15 18 38 / 0.8);
  }
</style>
