<script lang="ts">
  import { github } from "../github/githubStore.svelte";
  import Html from "../github/Html.svelte";
  import { repoPage } from "../github/page.svelte";
  import Reading from "../ui/Reading.svelte";

  /** A repository's README. `under`: below what you write in its note, and only if it has one. */
  let { repo, under = false }: { repo: string; under?: boolean } = $props();
</script>

{#await github.readme(repo)}
  {#if !under}<Reading />{/if}
{:then html}
  {#if html}
    <section class:under>
      {#if under}
        <p class="muted small">
          README, from
          <button class="link" onclick={() => repoPage.open(repo)}>{repo}</button>
        </p>
      {/if}
      <Html {html} base={{ repo, branch: github.info(repo)?.default_branch ?? "HEAD" }} />
    </section>
  {:else if !under}<p class="muted">This repository has no README</p>{/if}
{:catch error}
  <p class="muted small">Its README couldn't be read: {error}</p>
{/await}

<style>
  section {
    max-width: 720px;
  }
  .under {
    margin-top: 24px;
    padding-top: 16px;
    border-top: 1px solid var(--line);
  }
  .under > p {
    margin-bottom: 16px;
  }
</style>
