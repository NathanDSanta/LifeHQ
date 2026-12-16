<script lang="ts">
  import { onMount } from "svelte";
  import { notify } from "../../cmdline/notify.svelte";
  import { syncApi } from "../../sync/api";
  import { sync } from "../../sync/sync.svelte";
  import { openExternal } from "../../app/external";
  import Row from "./Row.svelte";

  const GUIDE = "https://github.com/NathanDSanta/LifeHQ/wiki/LifeHQ-server";

  let url = $state("");
  let token = $state("");
  let result = $state<{ ok: boolean; text: string } | null>(null);
  let checking = $state(false);
  const o = $derived(sync.overview);

  onMount(async () => {
    await sync.refresh();
    url = sync.overview?.serverUrl ?? "";
  });

  async function save() {
    try {
      await syncApi.saveServer(url, token);
      token = "";
      await sync.refresh();
      await check();
    } catch (error) {
      result = { ok: false, text: String(error) };
    }
  }

  async function check() {
    checking = true;
    try {
      const version = await syncApi.checkServer();
      result = { ok: true, text: `Connected: LifeHQ server ${version}` };
    } catch (error) {
      result = { ok: false, text: String(error) };
    }
    checking = false;
  }

  async function clear() {
    url = "";
    await syncApi.saveServer("", "");
    await sync.refresh();
    result = null;
    notify.show("Server removed");
  }
</script>

{#if o}
  <Row label="Address" hint="For example http://192.168.1.20:8787">
    <input type="text" bind:value={url} placeholder="http://…:8787" spellcheck="false" />
  </Row>
  <Row label="Token" hint="LIFEHQ_TOKEN from the server's .env.">
    <input
      type="password"
      bind:value={token}
      placeholder={o.serverTokenSet ? "Saved (type to change)" : "Paste the token"}
    />
  </Row>
  <Row label="Connection" hint={result?.text ?? "Save, then LifeHQ checks it."}>
    {#if o.serverUrl}<button onclick={clear}>Remove</button>{/if}
    <button disabled={checking || !o.serverUrl} onclick={check}>Test</button>
    <button class="primary" disabled={!url.trim()} onclick={save}>Save</button>
  </Row>
  {#if result}
    <p class="result" class:ok={result.ok}>{result.text}</p>
  {/if}
  <p class="muted small">
    Optional. It keeps encrypted backups and helps your devices reach each other; it can't read your
    notes. Run your own with Docker: see the
    <a href={GUIDE} onclick={(e) => (e.preventDefault(), openExternal(GUIDE))}>
      LifeHQ server guide
    </a>.
  </p>
{/if}

<style>
  .result {
    margin: 0.2rem 0 0.6rem;
    font-size: 0.85rem;
    color: var(--danger);
  }
  .result.ok {
    color: oklch(0.72 0.15 150);
  }
  .small {
    font-size: 0.83rem;
    margin-top: 0.8rem;
  }
</style>
