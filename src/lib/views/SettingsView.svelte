<script lang="ts">
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { open } from "@tauri-apps/plugin-dialog";
  import { app } from "../app/state.svelte";
  import { isTauri } from "../fs/tauriStore";
  import { importModel, listModels, type AssetKind } from "../hub/assets";
  import { BUILTIN_MAPS } from "../hub/maps";
  import { SKINS } from "../hub/skins";
  import EditorSettings from "./EditorSettings.svelte";
  import KeymapSettings from "./KeymapSettings.svelte";

  let vaultPath = $state("");
  let models = $state<Record<AssetKind, string[]>>({ maps: [], characters: [], pets: [] });

  onMount(async () => {
    if (isTauri()) vaultPath = await invoke<string>("vault_root");
    await refreshModels();
  });

  async function refreshModels() {
    const store = app.fileStore;
    if (!store) return;
    for (const kind of ["maps", "characters", "pets"] as AssetKind[]) {
      models[kind] = await listModels(store, kind);
    }
  }

  async function chooseVault() {
    const folder = await open({ directory: true, title: "Choose your vault folder" });
    if (typeof folder !== "string") return;
    await invoke("vault_set_root", { path: folder });
    location.reload(); // simplest way to reload every view from the new vault
  }

  async function importGlb(kind: AssetKind, files: FileList | null) {
    const file = files?.[0];
    if (!file || !app.fileStore) return;
    const name = await importModel(app.fileStore, kind, file);
    await refreshModels();
    if (kind === "maps") await app.updateSettings({ hubMap: `custom:${name}` });
    if (kind === "characters") await app.updateSettings({ hubCharacter: name });
    if (kind === "pets") await app.updateSettings({ pet: name });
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

  <div class="card group">
    <h2>3D hub</h2>
    <label>
      Room
      <select
        value={app.settings.hubMap}
        onchange={(e) => app.updateSettings({ hubMap: e.currentTarget.value })}
      >
        {#each BUILTIN_MAPS as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
        {#each models.maps as name (name)}<option value="custom:{name}">
            {name} (yours)
          </option>{/each}
      </select>
    </label>
    <label>
      Skin
      <select
        value={app.settings.hubSkin}
        onchange={(e) => app.updateSettings({ hubSkin: e.currentTarget.value })}
      >
        {#each SKINS as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
      </select>
    </label>
    <label>
      Character
      <select
        value={app.settings.hubCharacter}
        onchange={(e) => app.updateSettings({ hubCharacter: e.currentTarget.value })}
      >
        <option value="builtin">Built-in (make it in the hub's character creator)</option>
        {#each models.characters as name (name)}<option value={name}>{name}</option>{/each}
      </select>
    </label>
    <label>
      Pet
      <select
        value={app.settings.pet}
        onchange={(e) => app.updateSettings({ pet: e.currentTarget.value })}
      >
        <option value="builtin">Built-in (pick them in the hub's character creator)</option>
        {#each models.pets as name (name)}<option value={name}>{name}</option>{/each}
      </select>
    </label>
    <p class="muted">
      Add your own models made in Blender (.glb). The guide on the website shows how to tag
      furniture.
    </p>
    <div class="row">
      {#each [["maps", "Import room"], ["characters", "Import character"], ["pets", "Import pet"]] as [kind, label] (kind)}
        <label class="button">
          {label}
          <input
            type="file"
            accept=".glb"
            hidden
            onchange={(e) => importGlb(kind as AssetKind, e.currentTarget.files)}
          />
        </label>
      {/each}
    </div>
  </div>

  {#if isTauri()}
    <div class="card group">
      <h2>Desktop companion</h2>
      <p class="muted">
        Your whole room floats on your desktop as a little diorama, with your character and pets
        living in it while you work. Drag it anywhere.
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
  .button {
    background: var(--panel-2);
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    padding: 0.4rem 0.8rem;
    cursor: pointer;
  }
  code {
    background: var(--panel-2);
    padding: 0.1rem 0.4rem;
    border-radius: 6px;
  }
</style>
