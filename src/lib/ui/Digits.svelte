<script lang="ts">
  import { ease } from "./motion";

  /** Figures where only what changed rolls in from below. */
  let { value }: { value: string } = $props();

  function roll(_node: Element) {
    return {
      duration: 260,
      easing: ease,
      css: (t: number) => `opacity:${t};transform:translateY(${(1 - t) * 30}%)`,
    };
  }
</script>

<span role="img" aria-label={value}>
  <!-- Counted from the right, so 9:59 turning into 10:00 keeps each figure in its place. -->
  {#each [...value] as figure, i (value.length - i)}{#key figure}<b in:roll>
        {figure}
      </b>{/key}{/each}
</span>

<style>
  span {
    display: inline-flex;
    font-variant-numeric: tabular-nums;
  }
  b {
    font-weight: inherit;
  }
</style>
