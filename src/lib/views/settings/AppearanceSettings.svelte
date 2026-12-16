<script lang="ts">
  import { app } from "../../app/state.svelte";
  import type { Settings } from "../../app/settings";
  import { PALETTES, paletteGradient, type FolderPalette } from "../../sidebar/folderColors";
  import Row from "./Row.svelte";

  const set = (patch: Partial<Settings>) => app.updateSettings(patch);
  const palettes = Object.entries(PALETTES) as [FolderPalette, { label: string }][];
</script>

<Row label="Theme">
  <select
    value={app.settings.theme}
    onchange={(e) => set({ theme: e.currentTarget.value as Settings["theme"] })}
  >
    <option value="dark">Dark</option>
    <option value="light">Light</option>
  </select>
</Row>

<Row label="Folder colours" hint="One gradient across your folders, in the sidebar and the graph.">
  <span class="preview" style:background={paletteGradient(app.settings.folderColors)}></span>
  <select
    value={app.settings.folderColors}
    onchange={(e) => set({ folderColors: e.currentTarget.value as FolderPalette })}
  >
    {#each palettes as [id, palette] (id)}<option value={id}>{palette.label}</option>{/each}
  </select>
</Row>

<Row label="Banners" hint="Pictures at the top of notes. Set one with :Banner https://…">
  <select
    value={app.settings.banners}
    onchange={(e) => set({ banners: e.currentTarget.value as Settings["banners"] })}
  >
    <option value="all">On every note</option>
    <option value="daily">Diary and notes with a banner</option>
    <option value="off">Off</option>
  </select>
</Row>

<style>
  .preview {
    width: 4.5rem;
    height: 0.6rem;
    border-radius: 999px;
  }
</style>
