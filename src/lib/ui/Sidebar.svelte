<script lang="ts">
  import { app, type ViewId } from "../app/state.svelte";
  import Icon from "./Icon.svelte";

  const ITEMS: { id: ViewId; label: string; icon: string }[] = [
    { id: "dashboard", label: "Dashboard", icon: "dashboard" },
    { id: "diary", label: "Diary", icon: "diary" },
    { id: "notes", label: "Notes", icon: "notes" },
    { id: "tasks", label: "Tasks", icon: "tasks" },
    { id: "music", label: "Music", icon: "music" },
  ];

  function go(id: ViewId) {
    app.openNote = null;
    app.go(id);
  }
</script>

<nav>
  <div class="brand">
    <img src="/logo.svg" alt="" width="30" height="30" />
    <span>LifeHQ</span>
  </div>

  {#each ITEMS as item (item.id)}
    <button class="ghost item" class:active={app.view === item.id} onclick={() => go(item.id)}>
      <Icon name={item.icon} />
      {item.label}
    </button>
  {/each}

  <div class="spacer"></div>

  <button class="hub-button" onclick={() => app.updateSettings({ mode: "hub" })}>
    <Icon name="hub" />
    Enter 3D hub
  </button>
  <button class="ghost item" class:active={app.view === "settings"} onclick={() => go("settings")}>
    <Icon name="settings" />
    Settings
  </button>
</nav>

<style>
  nav {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    padding: 1rem 0.75rem;
    background: var(--panel);
    border-right: 1px solid var(--line);
    width: 13.5rem;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-weight: 700;
    font-size: 1.15rem;
    padding: 0 0.5rem 1rem;
  }
  .item {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    text-align: left;
    padding: 0.55rem 0.7rem;
    color: var(--muted);
    position: relative;
  }
  .item.active {
    color: var(--text);
    background: var(--panel-2);
  }
  .item.active::before {
    content: "";
    position: absolute;
    left: -0.75rem;
    top: 20%;
    bottom: 20%;
    width: 3px;
    border-radius: 3px;
    background: var(--accent);
  }
  .spacer {
    flex: 1;
  }
  .hub-button {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 0.4rem;
    padding: 0.65rem 0.8rem;
    border: none;
    color: #fff;
    background: linear-gradient(120deg, var(--accent), var(--accent-2));
    box-shadow: 0 6px 20px color-mix(in srgb, var(--accent) 35%, transparent);
  }
</style>
