<script lang="ts">
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { CompanionScene } from "./lib/hub/companion";
  import { createStore } from "./lib/app/backend";
  import { app } from "./lib/app/state.svelte";
  import type { Settings } from "./lib/app/settings";
  import { onSettingsChanged } from "./lib/app/settingsSync";
  import { dressCharacter, dressPets } from "./lib/hub/dress";
  import { themeById } from "./lib/hub/rooms";

  let container = $state<HTMLElement>();

  onMount(() => {
    document.body.classList.add("transparent");
    let scene: CompanionScene | null = null;
    let stopListening = () => {};
    const start = async () => {
      await app.init(await createStore());
      scene = new CompanionScene(container!);
      await apply(scene, app.settings, null);
      stopListening = await onSettingsChanged((next) => {
        if (scene) apply(scene, next, app.settings);
        app.settings = next;
      });
    };
    start();
    const onResize = () => scene?.resize();
    window.addEventListener("resize", onResize);
    return () => {
      stopListening();
      window.removeEventListener("resize", onResize);
      scene?.dispose();
    };
  });

  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

  /** Rebuilds only what changed since `before` (everything when before is null). */
  async function apply(scene: CompanionScene, s: Settings, before: Settings | null) {
    if (!before || !same(before.room, s.room)) await scene.setRoom(s.room);
    if (!before || !same(before.avatar, s.avatar)) dressCharacter(scene.crew, s);
    if (!before || !same(before.pets, s.pets)) dressPets(scene.crew, s);
    scene.stage.setTint(themeById(s.room.theme).light);
  }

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
