<script lang="ts">
  import { app } from "../app/state.svelte";
  import type { SidebarTab } from "../app/settings";
  import { cmdline } from "../cmdline/cmdline.svelte";
  import Icon from "../ui/Icon.svelte";
  import FileTree from "./FileTree.svelte";
  import MusicPanel from "./MusicPanel.svelte";
  import TypesPanel from "./TypesPanel.svelte";

  const TABS: { id: SidebarTab; label: string; icon: string; keys: string }[] = [
    { id: "files", label: "Vault", icon: "folder", keys: "<leader>sf" },
    { id: "types", label: "Types", icon: "tag", keys: "<leader>st" },
    { id: "music", label: "Music", icon: "music", keys: "<leader>sm" },
  ];

  const tab = $derived(app.settings.sidebarTab);
</script>

<aside class="sidebar">
  <div class="tabs" role="tablist">
    {#each TABS as t (t.id)}
      <button
        class="ghost"
        role="tab"
        aria-selected={tab === t.id}
        class:active={tab === t.id}
        title="{t.label} ({t.keys})"
        onclick={() => app.updateSettings({ sidebarTab: t.id })}
      >
        <Icon name={t.icon} size={15} />
        <span>{t.label}</span>
      </button>
    {/each}
  </div>
  <div class="body">
    {#if tab === "files"}
      <div class="row">
        <span class="muted">Vault</span>
        <button
          class="ghost add"
          title="New note (:enew Title)"
          onclick={() => cmdline.openEx("enew ")}
        >
          <Icon name="plus" size={14} />
        </button>
      </div>
      <FileTree />
    {:else if tab === "types"}
      <TypesPanel />
    {:else}
      <MusicPanel />
    {/if}
  </div>
</aside>

<style>
  .sidebar {
    width: 16rem;
    flex: 0 0 16rem;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    min-height: 0;
  }
  .tabs {
    display: flex;
    gap: 0.2rem;
    margin: 0 0.4rem 0.2rem;
    padding: 0.2rem;
    border-radius: 999px;
    background: var(--panel);
  }
  .tabs button {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    padding: 0.3rem 0.2rem;
    font-size: 0.8rem;
    color: var(--muted);
    border: none;
    border-radius: 999px;
    background: transparent;
  }
  .tabs button.active {
    color: var(--text);
    background: var(--panel-2);
  }
  .body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 0.4rem 0.4rem 1rem;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.1rem 0.4rem 0.3rem;
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .add {
    padding: 0.2rem;
    display: inline-flex;
  }
</style>
