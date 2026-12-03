<script lang="ts">
  import { onMount } from "svelte";
  import { app } from "./lib/app/state.svelte";
  import { createStore } from "./lib/app/backend";

  let ready = $state(false);

  onMount(async () => {
    await app.init(await createStore());
    ready = true;
  });
</script>

<main class="splash">
  <img src="/logo.svg" alt="" width="96" height="96" />
  <h1>LifeHQ</h1>
  <p>{ready ? "Your vault is ready." : "Opening your vault…"}</p>
</main>

<style>
  .splash {
    display: grid;
    place-items: center;
    align-content: center;
    gap: 0.5rem;
    height: 100vh;
  }
</style>
