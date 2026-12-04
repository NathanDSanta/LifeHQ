<script lang="ts">
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";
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
    <button class="ghost icon" onclick={() => app.go("diary")} title="Today's diary">
      <Icon name="diary" size={16} />
    </button>
    <button class="ghost icon" onclick={() => app.go("tasks")} title="Tasks">
      <Icon name="tasks" size={16} />
    </button>
  </nav>

  <span class="spacer"></span>
  <span class="mode" class:on={modeLabel !== "NORMAL" && modeLabel !== "CTRL"} title="Editor mode">
    {modeLabel}
  </span>
  <button class="ghost icon" onclick={() => runAction("view.hub")} title="Open the 3D hub">
    <Icon name="hub" size={18} />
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
    gap: 0.25rem;
    height: 2.6rem;
    padding: 0 0.6rem;
    background: var(--bg);
    flex: 0 0 auto;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-weight: 600;
    padding: 0.25rem 0.5rem;
  }
  nav {
    display: flex;
    gap: 0.1rem;
  }
  .icon {
    display: inline-flex;
    padding: 0.4rem;
    border-radius: 999px;
    color: var(--muted);
  }
  .icon:hover {
    color: var(--text);
    background: var(--panel-2);
  }
  .spacer {
    flex: 1;
  }
  .mode {
    font-family: var(--mono);
    font-size: 0.7rem;
    letter-spacing: 0.04em;
    color: var(--muted);
    margin-right: 0.4rem;
  }
  .mode.on {
    color: var(--accent);
  }
  .profile {
    position: relative;
    margin-left: 0.2rem;
  }
  .avatar {
    width: 1.9rem;
    height: 1.9rem;
    border-radius: 50%;
    padding: 0;
    border: none;
    font-size: 0.72rem;
    font-weight: 700;
    color: #fff;
    background: var(--avatar);
  }
</style>
