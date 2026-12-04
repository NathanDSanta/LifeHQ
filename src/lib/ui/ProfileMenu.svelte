<script lang="ts">
  import { app } from "../app/state.svelte";
  import { ui } from "../app/ui.svelte";

  const COLORS = ["#8b7bff", "#4fd1c5", "#ffb347", "#ff6b81", "#6bcBff", "#9be15d"];
  const profile = $derived(app.settings.profile);

  function update(patch: Partial<typeof profile>) {
    app.updateSettings({ profile: { ...profile, ...patch } });
  }
</script>

<div class="menu card" role="dialog" aria-label="Profile">
  <label>
    <span class="muted">Display name</span>
    <input
      value={profile.name}
      placeholder="Your name"
      onchange={(e) => update({ name: e.currentTarget.value.trim() })}
    />
  </label>
  <div>
    <span class="muted">Colour</span>
    <div class="swatches">
      {#each COLORS as color (color)}
        <button
          class="swatch"
          class:on={profile.color === color}
          style:background={color}
          aria-label="Colour {color}"
          onclick={() => update({ color })}
        ></button>
      {/each}
    </div>
  </div>
  <p class="muted small">
    This profile is how others will see you in multiplayer rooms, which are coming later. It stays
    on this vault for now.
  </p>
  <button onclick={() => (ui.profileOpen = false)}>Close</button>
</div>

<style>
  .menu {
    position: absolute;
    right: 0;
    top: 2.6rem;
    z-index: 30;
    width: 17rem;
    padding: 0.9rem;
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }
  .swatches {
    display: flex;
    gap: 0.4rem;
    margin-top: 0.3rem;
  }
  .swatch {
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 50%;
    padding: 0;
    border: 2px solid transparent;
  }
  .swatch.on {
    border-color: var(--text);
  }
  .small {
    font-size: 0.8rem;
    margin: 0;
  }
</style>
