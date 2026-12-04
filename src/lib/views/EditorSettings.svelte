<script lang="ts">
  import { app } from "../app/state.svelte";
  import type { Settings } from "../app/settings";

  const set = (patch: Partial<Settings>) => app.updateSettings(patch);
</script>

<div class="card group">
  <h2>Editor</h2>
  <label>
    <span>
      Vim mode
      <small class="muted">Off: every shortcut becomes a Ctrl shortcut</small>
    </span>
    <input
      type="checkbox"
      checked={app.settings.vimMode}
      onchange={(e) => set({ vimMode: e.currentTarget.checked })}
    />
  </label>
  <label>
    Line numbers
    <select
      value={app.settings.lineNumbers}
      onchange={(e) => set({ lineNumbers: e.currentTarget.value as Settings["lineNumbers"] })}
    >
      <option value="relative">Relative (like set rnu)</option>
      <option value="absolute">Absolute</option>
      <option value="off">Off</option>
    </select>
  </label>
  <label>
    Banners
    <select
      value={app.settings.banners}
      onchange={(e) => set({ banners: e.currentTarget.value as Settings["banners"] })}
    >
      <option value="all">On every note</option>
      <option value="daily">Diary notes, and notes with a banner image</option>
      <option value="off">Off</option>
    </select>
  </label>
  <p class="muted">
    Give a note its own banner with <code>banner: https://…</code> (or a picture in your vault) and
    <code>banner_icon: 🌱</code> in its frontmatter, or run <code>:Banner https://…</code>.
  </p>
</div>

<style>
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
    gap: 1rem;
  }
  label span {
    display: flex;
    flex-direction: column;
  }
  label select {
    min-width: 14rem;
  }
  input[type="checkbox"] {
    accent-color: var(--accent);
    width: 1.1rem;
    height: 1.1rem;
  }
  code {
    background: var(--panel-2);
    padding: 0.1rem 0.4rem;
    border-radius: 6px;
  }
</style>
