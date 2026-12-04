<script lang="ts">
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { open } from "@tauri-apps/plugin-dialog";
  import { app } from "../app/state.svelte";
  import { isTauri } from "../fs/tauriStore";
  import EditorSettings from "./EditorSettings.svelte";
  import KeymapSettings from "./KeymapSettings.svelte";

  let vaultPath = $state("");

  onMount(async () => {
    if (isTauri()) vaultPath = await invoke<string>("vault_root");
  });

  async function chooseVault() {
    const folder = await open({ directory: true, title: "Choose your vault folder" });
    if (typeof folder !== "string") return;
    await invoke("vault_set_root", { path: folder });
    location.reload(); // simplest way to reload every view from the new vault
  }

  const companion = (action: "open" | "close") => invoke(`companion_${action}`);
</script>

<section class="settings">
  <h1>Settings</h1>

  <div class="card group">
    <h2>Vault</h2>
    {#if isTauri()}
      <p>Your notes live in <code>{vaultPath}</code>.</p>
      <button onclick={chooseVault}>Choose another folder…</button>
    {:else}
      <p class="muted">
        This is the browser preview with a demo vault. Install the desktop app to use your own
        folder.
      </p>
    {/if}
  </div>

  <div class="card group">
    <h2>Appearance</h2>
    <label>
      Theme
      <select
        value={app.settings.theme}
        onchange={(e) => app.updateSettings({ theme: e.currentTarget.value as "dark" | "light" })}
      >
        <option value="dark">Dark</option>
        <option value="light">Light</option>
      </select>
    </label>
  </div>

  <EditorSettings />
  <KeymapSettings />

  {#if isTauri()}
    <div class="card group">
      <h2>Desktop companion</h2>
      <p class="muted">
        Your room floats on your desktop as a little diorama, with your character and pets living in
        it while you work. Drag it anywhere. Pick the room and its furniture in the 3D hub.
      </p>
      <div class="row">
        <button class="primary" onclick={() => companion("open")}>Show companion</button>
        <button onclick={() => companion("close")}>Hide</button>
      </div>
    </div>
  {/if}
</section>

<style>
  /* Full width so the scrollbar sits at the window edge; the padding centres a 44rem column. */
  .settings {
    padding: 1.5rem max(2rem, calc((100% - 44rem) / 2));
    display: flex;
    flex-direction: column;
    gap: 1rem;
    height: 100%;
    overflow: auto;
  }
  .group {
    padding: 1rem 1.2rem;
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
  h2 {
    margin: 0;
    font-size: 1.05rem;
  }
  p {
    margin: 0;
  }
  label {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  label select {
    min-width: 14rem;
  }
  .row {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  code {
    background: var(--panel-2);
    padding: 0.1rem 0.4rem;
    border-radius: 6px;
  }
</style>
