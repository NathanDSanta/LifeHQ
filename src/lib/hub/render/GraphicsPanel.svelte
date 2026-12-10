<script lang="ts">
  import {
    GAME_ACTIONS,
    GPU_MODES,
    QUALITIES,
    type GameAction,
    type GpuMode,
    type HubGraphics,
    type Quality,
  } from "./graphics";
  import { presetFor } from "./quality";

  /** The hub's graphics panel: how much the hub may use the graphics card on this computer. */
  let {
    graphics,
    fps,
    game = false,
    onChange,
    onClose,
  }: {
    graphics: HubGraphics;
    /** Frames drawn in the last second. */
    fps: number;
    /** A game is running now. */
    game?: boolean;
    onChange: (graphics: HubGraphics) => void;
    onClose: () => void;
  } = $props();

  const MODES: Record<GpuMode, { name: string; hint: string }> = {
    full: { name: "Full", hint: "Best look at 60 fps. Uses the graphics card fully." },
    eco: { name: "Eco", hint: "Almost as good at 30 fps, and draws only when something moves." },
    processor: {
      name: "Processor",
      hint: "Draws on the processor at 20 fps and leaves the graphics card to your games. Switching to or from it reopens the hub.",
    },
    off: { name: "Off", hint: "Draws nothing. The hub keeps its last picture." },
  };

  const QUALITY_NAMES: Record<Quality, string> = {
    auto: "Auto",
    light: "Light",
    balanced: "Balanced",
    high: "High",
  };

  const GAME: Record<GameAction, { name: string; hint: string }> = {
    pause: {
      name: "Pause",
      hint: "Stop drawing, and carry on 5 seconds after the game closes.",
    },
    light: { name: "Draw lightly", hint: "Keep drawing at 20 fps on Light." },
    keep: { name: "Keep going", hint: "Change nothing while you play." },
  };

  /** Drawing lightly for a game uses Processor's preset. */
  const preset = $derived(
    presetFor(game && graphics.onGame === "light" ? "processor" : graphics.gpu, graphics.quality),
  );
</script>

<aside class="graphics" aria-label="Graphics">
  <header>
    <h2>Graphics</h2>
    <button onclick={onClose} aria-label="Close">×</button>
  </header>
  <div class="scroll">
    <h3>Graphics card</h3>
    <div class="modes" role="radiogroup" aria-label="GPU mode">
      {#each GPU_MODES as mode (mode)}
        <button
          role="radio"
          aria-checked={graphics.gpu === mode}
          class:on={graphics.gpu === mode}
          onclick={() => onChange({ ...graphics, gpu: mode })}
        >
          <strong>{MODES[mode].name}{mode === "eco" ? " (default)" : ""}</strong>
          <span class="muted">{MODES[mode].hint}</span>
        </button>
      {/each}
    </div>

    <h3>Quality</h3>
    <div class="chips" role="radiogroup" aria-label="Quality">
      {#each QUALITIES as q (q)}
        <button
          role="radio"
          aria-checked={graphics.quality === q}
          class:on={graphics.quality === q}
          disabled={graphics.gpu === "processor" || graphics.gpu === "off"}
          onclick={() => onChange({ ...graphics, quality: q })}
        >
          {QUALITY_NAMES[q]}
        </button>
      {/each}
    </div>
    <p class="muted small">
      {#if graphics.gpu === "processor"}
        Processor always draws on Light.
      {:else if graphics.quality === "auto"}
        Auto picks High on Full and Balanced on Eco.
      {:else}
        Light draws fewer pixels and soft shadows under feet; High adds sharper edges and live
        shadows.
      {/if}
    </p>

    <h3>While a game runs</h3>
    <div class="chips" role="radiogroup" aria-label="While a game runs">
      {#each GAME_ACTIONS as action (action)}
        <button
          role="radio"
          aria-checked={graphics.onGame === action}
          class:on={graphics.onGame === action}
          disabled={graphics.gpu === "off"}
          onclick={() => onChange({ ...graphics, onGame: action })}
        >
          {GAME[action].name}
        </button>
      {/each}
    </div>
    <p class="muted small">
      {GAME[graphics.onGame].hint} Games are spotted through GameMode and Steam on Linux, and full-screen
      apps on Windows.
    </p>

    <p class="now">
      {#if graphics.gpu === "off"}
        Not drawing.
      {:else if game && graphics.onGame === "pause"}
        A game is running, so the hub is paused.
      {:else}
        Drawing <b>{fps}</b> frames a second on <b>{QUALITY_NAMES[preset]}</b>{game
          ? " while a game runs"
          : ""}.
      {/if}
    </p>
    <p class="muted small">Saved on this computer only. The tray menu switches the mode too.</p>
  </div>
</aside>

<style>
  .graphics {
    position: absolute;
    top: 4rem;
    right: 1rem;
    width: min(340px, 90vw);
    max-height: calc(100% - 5rem);
    display: flex;
    flex-direction: column;
    border-radius: 14px;
    border: 1px solid var(--line);
    background: rgb(14 16 34 / 0.88);
    backdrop-filter: blur(12px);
    color: #e8eaf6;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.7rem 0.9rem 0.3rem;
  }
  h2 {
    margin: 0;
    font-size: 1.05rem;
  }
  h3 {
    margin: 0.9rem 0 0.35rem;
    font-size: 0.72rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .scroll {
    overflow-y: auto;
    padding: 0.3rem 0.9rem 0.9rem;
  }
  .modes {
    display: grid;
    gap: 0.4rem;
  }
  .modes button {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    text-align: left;
    font-size: 0.78rem;
    padding: 0.5rem 0.6rem;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  .chips button {
    border-radius: 999px;
    padding: 0.2rem 0.65rem;
    font-size: 0.78rem;
  }
  button.on {
    border-color: var(--hl);
    color: var(--hl);
  }
  button:disabled {
    opacity: 0.45;
  }
  .small {
    font-size: 0.75rem;
    margin: 0.5rem 0 0;
  }
  .now {
    margin: 1rem 0 0;
    font-size: 0.82rem;
  }
</style>
