<script lang="ts">
  import { openExternal } from "../../app/external";
  import Html from "../../github/Html.svelte";
  import { Pages } from "../../github/pages.svelte";
  import { ago, PAGE, web } from "../../github/web";
  import LucideIcon from "../../ui/icons/LucideIcon.svelte";
  import { notify } from "../../ui/notify.svelte";
  import Sheet from "../../ui/Sheet.svelte";
  import More from "./More.svelte";

  /** Versions, newest first, with their notes and files. */
  let { repo, main }: { repo: string; main: string } = $props();

  let round = $state(0);
  const list = $derived.by(() => {
    void round;
    return new Pages((page) => web.releases(repo, page), PAGE);
  });
  let form = $state<{
    tag_name: string;
    name: string;
    body: string;
    draft: boolean;
    prerelease: boolean;
    generate_release_notes: boolean;
  } | null>(null);
  let busy = $state(false);
  let error = $state("");

  function start() {
    error = "";
    form = {
      tag_name: "",
      name: "",
      body: "",
      draft: false,
      prerelease: false,
      generate_release_notes: true,
    };
  }

  async function publish() {
    if (!form) return;
    busy = true;
    error = "";
    try {
      const tag = form.tag_name.trim();
      await web.newRelease(repo, {
        ...form,
        tag_name: tag,
        name: form.name.trim() || tag,
        target_commitish: main,
      });
      notify.show(form.draft ? `${tag} is saved as a draft` : `${tag} is out`);
      form = null;
      round++;
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }

  function size(bytes: number): string {
    return bytes < 1_048_576
      ? `${Math.ceil(bytes / 1024)} KB`
      : `${(bytes / 1_048_576).toFixed(1)} MB`;
  }
</script>

<div class="bar">
  <button class="ghost" onclick={start}><LucideIcon name="plus" /> New release</button>
</div>
{#each list.items as release (release.id)}
  <article>
    <header>
      <h2>{release.name || release.tag_name}</h2>
      <p class="muted">
        {[
          release.tag_name,
          release.draft ? "draft" : release.prerelease ? "pre-release" : "",
          ago(release.published_at ?? release.created_at),
        ]
          .filter(Boolean)
          .join(" · ")}
        ·
        <button class="link" onclick={() => openExternal(release.html_url)}>On GitHub</button>
      </p>
    </header>
    {#if release.body_html}<Html html={release.body_html} />{/if}
    <ul class="rows">
      {#each release.assets as asset (asset.name)}
        <li>
          <button class="ghost" onclick={() => openExternal(asset.browser_download_url)}>
            <LucideIcon name="download" />
            <span class="title">{asset.name}</span>
            <span class="muted">{asset.download_count} downloads</span>
            <span class="muted when">{size(asset.size)}</span>
          </button>
        </li>
      {/each}
    </ul>
  </article>
{/each}
<More {list} none="No releases yet" />

{#if form}
  <Sheet label="New release" width={480} fit onclose={() => (form = null)}>
    <h2>New release</h2>
    <form onsubmit={(e) => (e.preventDefault(), void publish())}>
      <!-- svelte-ignore a11y_autofocus -->
      <input autofocus bind:value={form.tag_name} placeholder="Tag, like v0.3.0" aria-label="Tag" />
      <input bind:value={form.name} placeholder="Name, if it isn't the tag" aria-label="Name" />
      <textarea bind:value={form.body} rows="5" placeholder="What's new" aria-label="Notes"
      ></textarea>
      <label>
        <input type="checkbox" bind:checked={form.generate_release_notes} />
        List the merged pull requests too
      </label>
      <label><input type="checkbox" bind:checked={form.prerelease} /> Not ready for everyone</label>
      <label><input type="checkbox" bind:checked={form.draft} /> Keep it as a draft</label>
      <p class="muted small">
        If the tag doesn't exist, GitHub makes it from the latest commit on {main}.
      </p>
      {#if error}<p class="error">{error}</p>{/if}
      <div class="buttons">
        <button type="button" class="ghost" onclick={() => (form = null)}>Cancel</button>
        <button class="primary" disabled={busy || !form.tag_name.trim()}>
          {busy ? "Publishing" : form.draft ? "Save draft" : "Publish"}
        </button>
      </div>
    </form>
  </Sheet>
{/if}

<style>
  .bar {
    display: flex;
    justify-content: flex-end;
  }
  article {
    padding-bottom: 24px;
    margin-bottom: 24px;
    border-bottom: 1px solid var(--line);
  }
  header {
    margin-bottom: 12px;
  }
  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 16px;
  }
  label {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--soft);
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
</style>
