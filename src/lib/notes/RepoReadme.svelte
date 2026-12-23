<script lang="ts">
  import { github } from "../github/githubStore.svelte";
  import Html from "../github/Html.svelte";
  import { repoPage } from "../github/page.svelte";

  /** A repository's README in its note, under what you write there yourself. */
  let { repo }: { repo: string } = $props();
</script>

{#await github.readme(repo) then html}
  {#if html}
    <section>
      <p class="muted small">
        README, from
        <button class="link" onclick={() => repoPage.open(repo)}>{repo}</button>
      </p>
      <Html {html} base={{ repo, branch: github.info(repo)?.default_branch ?? "HEAD" }} />
    </section>
  {/if}
{:catch error}
  <p class="muted small">Its README couldn't be read: {error}</p>
{/await}

<style>
  section {
    margin-top: 24px;
    padding-top: 16px;
    border-top: 1px solid var(--line);
  }
  section > p {
    margin-bottom: 16px;
  }
</style>
