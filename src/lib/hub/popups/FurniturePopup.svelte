<script lang="ts">
  import { fly } from "svelte/transition";
  import type { FileStore } from "../../fs/types";
  import type { ConsoleContext } from "../console/programs";
  import type { Skin } from "../skins";
  import type { Place, Weather } from "../sky/weather";
  import AppLinks from "./AppLinks.svelte";
  import Clock from "./Clock.svelte";
  import Computer from "./Computer.svelte";
  import NowPlaying from "./NowPlaying.svelte";
  import Papers from "./Papers.svelte";
  import Pictures from "./Pictures.svelte";
  import Terminal from "./Terminal.svelte";
  import { APP_TARGET, PANELS, PANEL_LABELS, type FurnitureAction, type PanelId } from "./panels";
  import { PROGRAMS } from "../console/programs";

  /**
   * What opens when you use a piece of furniture: one or more panels as tabs.
   * The gear lets you pick which panels this piece shows.
   */
  let {
    action,
    label,
    skin,
    ctx,
    panels,
    store,
    pictures,
    place,
    weather,
    onPanels,
    onPictures,
    onPlace,
    onClose,
  }: {
    action: FurnitureAction;
    label: string;
    skin: Skin;
    ctx: ConsoleContext;
    panels: PanelId[];
    store: FileStore;
    pictures: string[];
    place: Place | null;
    weather: Weather | null;
    onPanels: (panels: PanelId[]) => void;
    onPictures: (paths: string[]) => void;
    onPlace: (place: Place | null) => void;
    onClose: () => void;
  } = $props();

  let current = $state<PanelId | null>(null);
  let customizing = $state(false);
  const shown = $derived(current && panels.includes(current) ? current : panels[0]);

  function toggle(panel: PanelId) {
    const next = panels.includes(panel) ? panels.filter((p) => p !== panel) : [...panels, panel];
    if (next.length) onPanels(PANELS.filter((p) => next.includes(p)));
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === "Escape") onClose();
  }
</script>

<svelte:window onkeydown={onKey} />

<div
  class="popup"
  role="dialog"
  aria-label={label}
  style:--bg={skin.consoleBg}
  style:--fg={skin.consoleText}
  style:--hl={skin.consoleAccent}
  transition:fly={{ y: 24, duration: 240 }}
>
  <header>
    <strong>{label}</strong>
    {#if panels.length > 1}
      <nav>
        {#each panels as panel (panel)}
          <button class:on={shown === panel} onclick={() => (current = panel)}>
            {PANEL_LABELS[panel]}
          </button>
        {/each}
      </nav>
    {/if}
    <span class="grow"></span>
    <button
      class="icon"
      class:on={customizing}
      title="Choose what this shows"
      aria-label="Choose what this shows"
      onclick={() => (customizing = !customizing)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle
          cx="16"
          cy="6"
          r="2"
        /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" />
      </svg>
    </button>
    <button class="icon" onclick={onClose} aria-label="Close">×</button>
  </header>

  {#if customizing}
    <div class="choose">
      <p>Show on the {label.toLowerCase()}:</p>
      {#each PANELS as panel (panel)}
        <label>
          <input
            type="checkbox"
            checked={panels.includes(panel)}
            disabled={panels.length === 1 && panels.includes(panel)}
            onchange={() => toggle(panel)}
          />
          {PANEL_LABELS[panel]}
        </label>
      {/each}
    </div>
  {/if}

  <div class="body">
    {#key shown}
      {#if shown === "playing"}
        <NowPlaying music={ctx.music} />
      {:else if shown === "computer"}
        <Computer {ctx} onExit={onClose} />
      {:else if shown === "papers"}
        <Papers vault={ctx.vault} />
      {:else if shown === "pictures"}
        <Pictures {store} selected={pictures} onSelect={onPictures} />
      {:else if shown === "clock"}
        <Clock {place} {weather} {onPlace} />
      {:else if shown === "app"}
        <AppLinks target={APP_TARGET[action]} open={ctx.openInApp} />
      {:else if shown === "tasks" || shown === "diary" || shown === "notes"}
        <Terminal program={PROGRAMS[shown]} {ctx} onExit={onClose} />
      {/if}
    {/key}
  </div>
</div>

<style>
  .popup {
    position: absolute;
    left: 50%;
    bottom: 5%;
    translate: -50% 0;
    width: min(46rem, 94vw);
    height: min(30rem, 66vh);
    display: flex;
    flex-direction: column;
    background: var(--bg);
    color: var(--fg);
    border: 1px solid color-mix(in srgb, var(--hl) 55%, transparent);
    border-radius: 14px;
    box-shadow:
      0 0 0 1px rgb(0 0 0 / 0.4),
      0 0 40px color-mix(in srgb, var(--hl) 30%, transparent);
    backdrop-filter: blur(10px);
    overflow: hidden;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.5rem 0.6rem 0.5rem 0.9rem;
    border-bottom: 1px solid color-mix(in srgb, var(--hl) 25%, transparent);
  }
  header strong {
    color: var(--hl);
    font-size: 0.9rem;
  }
  nav {
    display: flex;
    gap: 0.2rem;
  }
  nav button,
  .icon {
    background: transparent;
    border: 1px solid transparent;
    color: var(--fg);
    padding: 0.2rem 0.6rem;
    font-size: 0.82rem;
    border-radius: 999px;
  }
  nav button.on,
  .icon.on {
    border-color: color-mix(in srgb, var(--hl) 60%, transparent);
    color: var(--hl);
  }
  .icon {
    padding: 0.2rem 0.4rem;
    font-size: 1.1rem;
    line-height: 1;
  }
  .icon svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
  }
  .grow {
    flex: 1;
  }
  .choose {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem 1rem;
    padding: 0.6rem 0.9rem;
    border-bottom: 1px solid color-mix(in srgb, var(--hl) 25%, transparent);
    font-size: 0.85rem;
  }
  .choose p {
    width: 100%;
    margin: 0;
    opacity: 0.7;
  }
  .choose label {
    display: inline-flex;
    gap: 0.35rem;
    align-items: center;
  }
  .choose input {
    accent-color: var(--hl);
  }
  .body {
    flex: 1;
    min-height: 0;
  }
</style>
