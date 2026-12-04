<script lang="ts">
  import { optionLabel } from "../avatar/look";

  /** A row of chips to pick one option from. */
  let {
    label,
    options,
    value,
    onPick,
  }: {
    label: string;
    options: readonly string[];
    value: string;
    onPick: (v: string) => void;
  } = $props();
</script>

<div class="choice" role="radiogroup" aria-label={label}>
  <span class="label">{label}</span>
  <div class="chips">
    {#each options as option (option)}
      <button
        role="radio"
        aria-checked={option === value}
        class:on={option === value}
        onclick={() => onPick(option)}
      >
        {optionLabel(option)}
      </button>
    {/each}
  </div>
</div>

<style>
  .choice {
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
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  button {
    padding: 0.25rem 0.6rem;
    font-size: 0.85rem;
    border-radius: 999px;
    transition:
      background var(--quick),
      transform var(--instant);
  }
  button:active {
    transform: scale(0.95);
  }
  button.on {
    background: var(--hl, var(--accent));
    border-color: var(--hl, var(--accent));
    color: #fff;
  }
</style>
