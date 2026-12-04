<script lang="ts">
  import { onMount } from "svelte";
  import { createStore } from "./lib/app/backend";
  import { app } from "./lib/app/state.svelte";
  import { onSettingsChanged } from "./lib/app/settingsSync";
  import HubView from "./lib/hub/HubView.svelte";
  import { remoteMusic } from "./lib/hub/window/remote.svelte";

  /** The 3D hub in its own window. It reads the same vault and settings as the app. */
  let ready = $state(false);

  onMount(() => {
    let stop = () => {};
    const start = async () => {
      await app.init(await createStore());
      await remoteMusic.connect();
      stop = await onSettingsChanged((next) => (app.settings = next));
      ready = true;
    };
    start();
    return () => stop();
  });
</script>

<main class="hub-window">
  {#if ready}<HubView standalone />{/if}
</main>

<style>
  .hub-window {
    position: fixed;
    inset: 0;
  }
</style>
