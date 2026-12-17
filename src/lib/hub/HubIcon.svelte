<script lang="ts">
  import type { IconNode } from "lucide";

  /** A Lucide icon on the hub's buttons, drawn like the app's other line icons. */
  let { icon, size = 18 }: { icon: IconNode; size?: number } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.9"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#each icon as [tag, attrs], i (i)}
    <svelte:element this={tag} {...attrs} />
  {/each}
</svg>
