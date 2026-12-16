<script lang="ts">
  import { onMount } from "svelte";
  import { notify } from "../../cmdline/notify.svelte";
  import { ago } from "../../sync/api";
  import { syncApi } from "../../sync/api";
  import { sync } from "../../sync/sync.svelte";
  import { dialog } from "../../ui/dialog.svelte";
  import { ui } from "../../app/ui.svelte";
  import LucideIcon from "../../ui/icons/LucideIcon.svelte";
  import Row from "./Row.svelte";

  const o = $derived(sync.overview);
  const status = $derived(sync.status);
  let manual = $state("");

  onMount(async () => {
    await sync.refresh();
    manual = sync.overview?.manual.join(", ") ?? "";
  });

  /** Runs a command, shows its error if any, and reloads what the page shows. */
  async function act(work: () => Promise<unknown>) {
    try {
      await work();
    } catch (error) {
      notify.show(String(error), "error");
    }
    await sync.refresh();
  }

  async function showCode(code: string, fresh = false) {
    const copy = await dialog.confirm({
      title: fresh ? "Your pairing code" : "Pairing code",
      body: "On your other device: Settings → Sync → Join, and enter this code. Anyone with it can join, so keep it to yourself.",
      code,
      confirm: "Copy",
    });
    if (copy) {
      await navigator.clipboard.writeText(code);
      notify.show("Pairing code copied");
    }
  }

  const start = () => act(async () => showCode(await syncApi.pairNew(), true));
  const reveal = () => act(async () => showCode(await syncApi.code()));

  async function join() {
    const code = await dialog.prompt({
      title: "Join with a pairing code",
      body: "Copy it from Settings → Sync on a device that is already set up.",
      confirm: "Join",
      placeholder: "LHQ1-…",
    });
    if (code) await act(() => syncApi.pairJoin(code));
  }

  function setOptions(patch: { enabled?: boolean; lan?: boolean; manual?: string[] }) {
    if (!o) return;
    const addrs =
      patch.manual ??
      manual
        .split(/[,\s]+/)
        .map((a) => a.trim())
        .filter(Boolean);
    return act(() => syncApi.options(patch.enabled ?? o.syncEnabled, patch.lan ?? o.lan, addrs));
  }

  const via = { lan: "local network", server: "server", address: "address", incoming: "it called" };
</script>

{#if o}
  <Row
    label="Sync"
    hint={o.paired ? "Keeps this vault the same on your devices." : "Pair this device first."}
  >
    <input
      type="checkbox"
      checked={o.syncEnabled}
      disabled={!o.paired}
      onchange={(e) => setOptions({ enabled: e.currentTarget.checked })}
    />
  </Row>

  {#if !o.paired}
    <Row label="Pair this device" hint="Start a group here, or join one with a code.">
      <button onclick={start}>Start</button>
      <button class="primary" onclick={join}>Join…</button>
    </Row>
  {:else}
    <Row label="Pairing code" hint="Enter it on another device to add it.">
      <button onclick={reveal}>Show code</button>
    </Row>
  {/if}

  <Row label="This computer" hint="How your other devices see it.">
    <input
      type="text"
      value={o.deviceName}
      onchange={(e) => act(() => syncApi.renameDevice(e.currentTarget.value))}
    />
  </Row>

  <Row label="Local network" hint="Find devices on the same Wi-Fi or LAN.">
    <input
      type="checkbox"
      checked={o.lan}
      onchange={(e) => setOptions({ lan: e.currentTarget.checked })}
    />
  </Row>

  <Row label="Addresses" hint="Direct addresses, e.g. a NetBird IP and port.">
    <input
      type="text"
      bind:value={manual}
      placeholder="100.64.0.7:47660"
      onchange={() => setOptions({})}
    />
  </Row>

  <Row
    label="Server"
    hint={o.serverUrl
      ? `Helps devices meet and relays between them: ${o.serverUrl}`
      : "None: only direct connections. Optional."}
  >
    <button onclick={() => (ui.settingsCategory = "server")}>
      {o.serverUrl ? "Change…" : "Set up…"}
    </button>
  </Row>

  {#if o.paired && o.syncEnabled}
    <div class="devices">
      <div class="head">
        <span>
          Devices
          {#if status.port}<span class="muted">· this one listens on port {status.port}</span>{/if}
        </span>
        <button class="ghost now" disabled={status.syncing} onclick={() => act(syncApi.now)}>
          <span class:spin={status.syncing}><LucideIcon name="refresh-cw" size={14} /></span>
          {status.syncing ? "Syncing…" : "Sync now"}
        </button>
      </div>
      {#each status.peers as peer (peer.device)}
        <div class="peer">
          <span class="dot" class:ok={peer.lastSync && !peer.error} class:bad={peer.error}></span>
          <span class="name">{peer.name || peer.device}</span>
          <span class="muted small">
            {peer.error ??
              `synced ${ago(peer.lastSync)}${peer.route === "relay" ? " via the relay" : ""} · found by ${via[peer.via as keyof typeof via] ?? peer.via}`}
          </span>
        </div>
      {:else}
        <p class="muted small">
          No other device yet. Join from another device with the pairing code; they find each other
          on the local network, by address, or through a server.
        </p>
      {/each}
      {#if status.error}<p class="error small">{status.error}</p>{/if}
    </div>
  {/if}
  <p class="muted small note">
    Everything is encrypted between your devices with the pairing code's key. A server only ever
    sees scrambled data.
  </p>
{/if}

<style>
  .devices {
    margin-top: 0.6rem;
    padding: 0.7rem 0.9rem;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.4rem;
    font-weight: 500;
  }
  .now {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.85rem;
  }
  .spin {
    display: inline-flex;
    animation: spin 1s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  .peer {
    display: grid;
    grid-template-columns: auto auto 1fr;
    align-items: center;
    gap: 0.6rem;
    padding: 0.3rem 0;
  }
  .name {
    font-weight: 500;
  }
  .dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--muted);
  }
  .dot.ok {
    background: oklch(0.75 0.15 150);
  }
  .dot.bad {
    background: var(--danger);
  }
  .small {
    font-size: 0.83rem;
    margin: 0.2rem 0;
  }
  .error {
    color: var(--danger);
  }
  .note {
    margin-top: 0.9rem;
  }
</style>
