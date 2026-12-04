<script lang="ts">
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";
  import { cmdline } from "../cmdline/cmdline.svelte";
  import { runAction } from "../keys/actions";
  import { workspace } from "../workspace/workspace.svelte";
  import Icon from "./Icon.svelte";
  import ProfileMenu from "./ProfileMenu.svelte";

  const profile = $derived(app.settings.profile);
  const initials = $derived(
    (profile.name || "You")
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
  );
  const modeLabel = $derived(
    !app.settings.vimMode ? "CTRL" : workspace.activePath ? ui.vimMode.toUpperCase() : "NORMAL",
  );
</script>

<header class="topbar">
  <button class="ghost icon" onclick={() => runAction("sidebar.toggle")} title="Toggle sidebar">
    <Icon name="sidebar" size={18} />
  </button>
  <button class="ghost brand" onclick={() => app.go("dashboard")} title="Dashboard">
    <img src="/logo.svg" alt="" width="22" height="22" />
    <span>LifeHQ</span>
  </button>
  <nav>
    <button class="ghost icon" onclick={() => app.go("dashboard")} title="Dashboard">
      <Icon name="dashboard" size={16} />
    </button>
    <button class="ghost icon" onclick={() => app.go("diary")} title="Today's diary">
      <Icon name="diary" size={16} />
    </button>
    <button class="ghost icon" onclick={() => app.go("tasks")} title="Tasks">
      <Icon name="tasks" size={16} />
    </button>
  </nav>

  <button class="search" onclick={() => cmdline.openSearch()}>
    <Icon name="search" size={14} />
    <span>Search notes or type : for commands</span>
    <kbd>{app.settings.vimMode ? "Space Space" : "Ctrl+P"}</kbd>
  </button>

  <span class="mode" class:insert={modeLabel === "INSERT"} class:visual={modeLabel.startsWith("V")}>
    {modeLabel}
  </span>
  <button class="hub" onclick={() => runAction("view.hub")} title="Enter the 3D hub">
    <Icon name="hub" size={16} />
    <span>3D hub</span>
  </button>
  <button class="ghost icon" onclick={() => app.go("settings")} title="Settings">
    <Icon name="settings" size={18} />
  </button>
  <div class="profile">
    <button
      class="avatar"
      style:--avatar={profile.color}
      onclick={() => (ui.profileOpen = !ui.profileOpen)}
      title={profile.name || "Your profile"}
    >
      {initials}
    </button>
    {#if ui.profileOpen}<ProfileMenu />{/if}
  </div>
</header>

<style>
  .topbar {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    height: 2.75rem;
    padding: 0 0.6rem;
    background: var(--panel);
    border-bottom: 1px solid var(--line);
    flex: 0 0 auto;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-weight: 700;
    padding: 0.25rem 0.5rem;
  }
  nav {
    display: flex;
    gap: 0.1rem;
    margin-right: 0.5rem;
  }
  .icon {
    display: inline-flex;
    padding: 0.35rem;
    color: var(--muted);
  }
  .icon:hover {
    color: var(--text);
  }
  .search {
    flex: 0 1 26rem;
    margin: 0 auto;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.3rem 0.4rem 0.3rem 0.7rem;
    color: var(--muted);
    font-size: 0.85rem;
    border-radius: 999px;
    min-width: 0;
  }
  .search span {
    flex: 1;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  kbd {
    font-family: var(--mono);
    font-size: 0.72rem;
    padding: 0.1rem 0.45rem;
    border-radius: 999px;
    background: var(--panel);
    border: 1px solid var(--line);
  }
  .mode {
    font-family: var(--mono);
    font-size: 0.72rem;
    font-weight: 700;
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
    background: var(--accent);
    color: #fff;
  }
  .mode.insert {
    background: var(--accent-2);
    color: #10202a;
  }
  .mode.visual {
    background: var(--warm);
    color: #2a1a00;
  }
  .hub {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.3rem 0.7rem;
    border: none;
    color: #fff;
    background: linear-gradient(120deg, var(--accent), var(--accent-2));
  }
  .profile {
    position: relative;
  }
  .avatar {
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    padding: 0;
    font-size: 0.75rem;
    font-weight: 700;
    color: #fff;
    background: var(--avatar);
    border: 2px solid var(--panel-2);
  }
</style>
