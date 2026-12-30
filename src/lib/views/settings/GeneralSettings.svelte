<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { open } from "@tauri-apps/plugin-dialog";
  import { app } from "../../app/state.svelte";
  import type { Settings } from "../../app/settings";
  import { PALETTES, paletteGradient, type FolderPalette } from "../../sidebar/folderColors";
  import { isTauri } from "../../fs/tauriStore";
  import { renameDays } from "../../app/fileActions";
  import { noteIndex } from "../../app/noteIndex.svelte";
  import { notify } from "../../ui/notify.svelte";
  import { DAY_FORMATS, dayNames, formatDay, formatProblem } from "../../vault/dayNames.svelte";
  import Row from "./Row.svelte";

  const desktop = isTauri();

  async function chooseVault() {
    const folder = await open({ directory: true, title: "Choose your vault folder" });
    if (typeof folder !== "string") return;
    await invoke("vault_set_root", { path: folder });
    location.reload(); // simplest way to reload every view from the new vault
  }

  const format = $derived(app.settings.diaryNames[0]);
  /** Picked "Your own…", or already using one. */
  let own = $state(!DAY_FORMATS.includes(app.settings.diaryNames[0]));
  let renaming = $state(false);

  async function nameDays(next: string) {
    const problem = formatProblem(next);
    if (problem) return notify.show(problem, "warn");
    const before = app.settings.diaryNames.filter((f) => f !== next);
    await app.updateSettings({ diaryNames: [next, ...before] });
    await noteIndex.reload();
  }

  async function renameThem() {
    renaming = true;
    await renameDays();
    renaming = false;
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

<Row label="Diary notes" hint="Today is {dayNames.newPath(new Date()).replace(/\.md$/, '')}">
  <select
    aria-label="How diary notes are named"
    value={own ? "" : format}
    onchange={(e) => {
      own = !e.currentTarget.value;
      if (!own) void nameDays(e.currentTarget.value);
    }}
  >
    {#each DAY_FORMATS as f (f)}
      <option value={f}>
        {formatDay(f, new Date()).split("/").at(-1)}{f.includes("/")
          ? `, in ${formatDay(f.slice(0, f.lastIndexOf("/")), new Date())}`
          : ""}
      </option>
    {/each}
    <option value="">Your own…</option>
  </select>
</Row>
{#if own}
  <Row
    label="Your own name"
    hint="YYYY or YY, MMMM, MMM or MM, Do, D or DD, dddd. A / makes folders."
  >
    <input
      type="text"
      spellcheck="false"
      value={format}
      onchange={(e) => nameDays(e.currentTarget.value.trim())}
    />
  </Row>
{/if}
{#if dayNames.others.length}
  {@const count = dayNames.others.length}
  <Row
    label={count === 1 ? "1 day is named another way" : `${count} days are named another way`}
    hint="They work as they are. Renaming updates links to them."
  >
    <button disabled={renaming} onclick={renameThem}>{renaming ? "Renaming…" : "Rename"}</button>
  </Row>
{/if}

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
