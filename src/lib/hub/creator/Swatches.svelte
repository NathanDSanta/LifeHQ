<script lang="ts">
  /** A row of colour dots, plus a picker for any other colour. */
  let {
    palette,
    value,
    onPick,
    none,
  }: {
    palette: readonly string[];
    value: string;
    onPick: (color: string) => void;
    /** Adds a "none" dot first, e.g. for a pet without a collar. */
    none?: boolean;
  } = $props();
</script>

<div class="swatches">
  {#if none}
    <button
      class="dot none"
      class:on={value === "none"}
      title="None"
      aria-label="None"
      onclick={() => onPick("none")}
    ></button>
  {/if}
  {#each palette as color (color)}
    <button
      class="dot"
      class:on={value.toLowerCase() === color.toLowerCase()}
      style:background={color}
      title={color}
      aria-label={color}
      onclick={() => onPick(color)}
    ></button>
  {/each}
  <label class="dot custom" title="Any colour">
    <input
      type="color"
      value={value === "none" ? "#ffffff" : value}
      oninput={(e) => onPick(e.currentTarget.value)}
    />
  </label>
</div>

<style>
  .swatches {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }
  .dot {
    width: 28px;
    height: 28px;
    padding: 0;
    border-radius: 50%;
    border: 2px solid rgb(255 255 255 / 0.12);
    transition:
      transform var(--quick),
      box-shadow var(--quick);
  }
  .dot:hover {
    transform: scale(1.12);
  }
  .dot.on {
    box-shadow:
      0 0 0 2px var(--panel),
      0 0 0 4px var(--hl, var(--accent));
  }
  .none {
    background: linear-gradient(
      135deg,
      transparent 45%,
      var(--danger) 45%,
      var(--danger) 55%,
      transparent 55%
    );
  }
  .custom {
    position: relative;
    cursor: pointer;
    background: conic-gradient(red, yellow, lime, cyan, blue, magenta, red);
  }
  .custom input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }
</style>
