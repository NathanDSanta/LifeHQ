<script lang="ts">
  /** Colour swatches plus a picker for any other colour. */
  let {
    label,
    palette,
    value,
    onPick,
  }: {
    label: string;
    palette: readonly string[];
    value: string;
    onPick: (v: string) => void;
  } = $props();
</script>

<div class="colors" role="radiogroup" aria-label={label}>
  <span class="label">{label}</span>
  <div class="swatches">
    {#each palette as color (color)}
      <button
        role="radio"
        aria-checked={color === value}
        aria-label={color}
        class:on={color === value}
        style:background={color}
        onclick={() => onPick(color)}
      ></button>
    {/each}
    <label class="custom" title="Any colour" style:background={value}>
      <input type="color" {value} oninput={(e) => onPick(e.currentTarget.value)} />
      +
    </label>
  </div>
</div>

<style>
  .colors {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .label {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .swatches {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  button,
  .custom {
    width: 26px;
    height: 26px;
    padding: 0;
    border-radius: 50%;
    border: 2px solid rgb(255 255 255 / 0.15);
    transition: transform var(--instant);
  }
  button.on {
    border-color: #fff;
    transform: scale(1.12);
  }
  .custom {
    display: grid;
    place-items: center;
    font-weight: 700;
    color: #fff;
    text-shadow: 0 0 3px #000;
    cursor: pointer;
    position: relative;
  }
  .custom input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }
</style>
