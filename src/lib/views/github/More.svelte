<script lang="ts">
  import Reading from "../../ui/Reading.svelte";
  import type { Pages } from "../../github/pages.svelte";

  /** The end of a list: reading, what went wrong, nothing there, or the next page. */
  let { list, none }: { list: Pages<never> | Pages<any>; none: string } = $props();
</script>

{#if list.error}
  <p class="error">
    {list.error} <button class="link" onclick={list.next}>Try again</button>
  </p>
{:else if list.busy}
  <Reading text="Reading GitHub" />
{:else if list.more}
  <button class="ghost" onclick={list.next}>Show more</button>
{:else if !list.items.length}
  <p class="muted">{none}</p>
{/if}

<style>
  p {
    padding: 8px 0;
  }
</style>
