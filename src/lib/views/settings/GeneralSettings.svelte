<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { open } from "@tauri-apps/plugin-dialog";
  import { app } from "../../app/state.svelte";
  import type { Settings } from "../../app/settings";
  import { PALETTES, paletteGradient, type FolderPalette } from "../../sidebar/folderColors";
  import { isTauri } from "../../fs/tauriStore";
  import Row from "./Row.svelte";

  const desktop = isTauri();

  async function chooseVault() {
    const folder = await open({ directory: true, title: "Choose your vault folder" });
    if (typeof folder !== "string") return;
    await invoke("vault_set_root", { path: folder });
    location.reload(); // simplest way to reload every view from the new vault
  }

  const palettes = Object.entries(PALETTES) as [FolderPalette, { label: string }][];
</script>

<Row label="Theme">
  <select
    value={app.settings.theme}
    onchange={(e) => app.updateSettings({ theme: e.currentTarget.value as Settings["theme"] })}
  >
    <option value="dark">Dark</option>
    <option value="light">Light</option>
  </select>
</Row>

<Row label="Folder colours" hint="In the sidebar; the graph always has some.">
  {#if app.settings.folderColors !== "off"}
    <span class="preview" style:background={paletteGradient(app.settings.folderColors)}></span>
  {/if}
  <select
    value={app.settings.folderColors}
    onchange={(e) => app.updateSettings({ folderColors: e.currentTarget.value as FolderPalette })}
  >
    {#each palettes as [id, palette] (id)}<option value={id}>{palette.label}</option>{/each}
  </select>
</Row>

<Row label="Name of your notes" hint="Over the list of notes and in the window's title.">
  <input
    type="text"
    value={app.settings.vaultName}
    placeholder={app.vaultName}
    onchange={(e) => app.updateSettings({ vaultName: e.currentTarget.value.trim() })}
  />
</Row>

<Row
  label="Folder"
  hint={desktop ? app.rootPath : "The browser preview keeps its notes in memory."}
>
  {#if desktop}<button onclick={chooseVault}>Change…</button>{/if}
</Row>

<style>
  .preview {
    width: 64px;
    height: 8px;
    border-radius: 4px;
  }
</style>
