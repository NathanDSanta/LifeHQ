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
  import Icon from "./lib/ui/Icon.svelte";
  import { loadGraphics, onGraphicsChanged, type HubGraphics } from "./lib/hub/render/graphics";
  import { duringGame, loadGame, onGameChanged } from "./lib/hub/render/game";

  let container = $state<HTMLElement>();

  onMount(() => {
    document.body.classList.add("transparent");
    let scene: CompanionScene | null = null;
    let stopListening = () => {};
    let stopGraphics = () => {};
    let stopGame = () => {};
    let graphics: HubGraphics;
    let game = false;
    /** New settings, or a game starting or ending. */
    const draw = () => {
      const plan = duringGame(graphics, game);
      scene?.setGraphics(plan.graphics);
      scene?.hold(plan.hold);
    };
    const start = async () => {
      [graphics, game] = await Promise.all([loadGraphics(), loadGame()]);
      // With hub graphics off, the companion steps away too.
      if (graphics.gpu === "off") return close();
      await app.init(await createStore());
      scene = new CompanionScene(container!, duringGame(graphics, game).graphics);
      draw();
      await apply(scene, app.settings, null);
      stopListening = await onSettingsChanged((next) => {
        if (scene) apply(scene, next, app.settings);
        app.settings = next;
      });
      stopGraphics = await onGraphicsChanged((next: HubGraphics) => {
        graphics = next;
        if (next.gpu === "off") close();
        else draw();
      });
      stopGame = await onGameChanged((running) => {
        game = running;
        draw();
      });
    };
    start();
    const onResize = () => scene?.resize();
    window.addEventListener("resize", onResize);
    return () => {
      stopListening();
      stopGraphics();
      stopGame();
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
    scene.invalidate();
  }

  function close() {
    invoke("companion_close").catch(() => {});
  }

  /** Drag the companion anywhere on the desktop. */
  function drag(event: PointerEvent) {
    if (event.button === 0) getCurrentWindow().startDragging();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="companion" bind:this={container} onpointerdown={drag}>
  <div class="bar">
    <button
      onclick={() => invoke("youtube_open").catch(() => {})}
      title="Music"
      aria-label="Open YouTube Music"
    >
      <Icon name="music" size={14} />
    </button>
    <button onclick={() => getCurrentWindow().hide()} title="Hide" aria-label="Hide">
      <Icon name="x" size={14} />
    </button>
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
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0.3rem;
    background: rgb(15 18 38 / 0.8);
  }
</style>
