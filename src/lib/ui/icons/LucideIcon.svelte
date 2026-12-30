<script lang="ts">
  import { grow } from "../motion";
  import { NOTE_ICONS } from "./catalog";
  import { UI_ICONS } from "./uiIcons";

  /** One Lucide icon: from the note and folder set (catalog.ts) or the app's own (uiIcons.ts). */
  let { name, size = 16 }: { name: string; size?: number } = $props();

  const node = $derived(NOTE_ICONS[name] ?? UI_ICONS[name] ?? NOTE_ICONS["file-text"]);
</script>

<!-- When a button's icon changes (play to pause), the new one grows in. -->
{#key name}
  <svg
    in:grow
    data-icon={name}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {#each node as [tag, attrs], i (i)}
      <svelte:element this={tag} {...attrs} />
    {/each}
  </svg>
{/key}
