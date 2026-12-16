<script lang="ts">
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { open, save } from "@tauri-apps/plugin-dialog";
  import { notify } from "../../cmdline/notify.svelte";
  import { isTauri } from "../../fs/tauriStore";
  import {
    ago,
    formatBytes,
    syncApi,
    type BackupFile,
    type BackupLists,
    type RestoreFrom,
  } from "../../sync/api";
  import { sync } from "../../sync/sync.svelte";
  import { dialog } from "../../ui/dialog.svelte";
  import { ui } from "../../app/ui.svelte";
  import Row from "./Row.svelte";

  const desktop = isTauri();
  const o = $derived(sync.overview);
  let lists = $state<BackupLists | null>(null);
  let working = $state(false);

  onMount(async () => {
    await sync.refresh();
    await loadLists();
  });

  async function loadLists() {
    try {
      lists = await syncApi.backups();
    } catch (error) {
      notify.show(String(error), "error");
    }
  }

  async function setPassphrase() {
    const first = await dialog.prompt({
      title: o?.backupKeySet ? "Change the backup passphrase" : "Backup passphrase",
      body: "It locks every backup. LifeHQ can't recover it, so write it down somewhere safe.",
      confirm: "Next",
      secret: true,
      placeholder: "At least 8 characters",
    });
    if (!first) return;
    const again = await dialog.prompt({
      title: "Type it once more",
      confirm: "Save",
      secret: true,
    });
    if (again === null) return;
    if (again !== first) return notify.show("The two passphrases differ", "warn");
    await run(async () => {
      await syncApi.setPassphrase(first);
      notify.show("Backup passphrase saved");
    });
  }

  function setOptions(
    patch: Partial<{ folder: string; schedule: string; keep: number; toServer: boolean }>,
  ) {
    if (!o) return;
    return run(() =>
      syncApi.backupOptions({
        folder: patch.folder ?? o.backupFolder,
        schedule: patch.schedule ?? o.schedule,
        keep: patch.keep ?? o.keep,
        toServer: patch.toServer ?? o.toServer,
      }),
    );
  }

  async function chooseFolder() {
    const folder = await open({ directory: true, title: "Where should backups go?" });
    if (typeof folder === "string") await setOptions({ folder });
  }

  async function backUp(saveAs = false) {
    let file: string | undefined;
    if (saveAs) {
      const picked = await save({
        title: "Save a backup",
        defaultPath: `LifeHQ backup ${new Date().toISOString().slice(0, 10)}.lhqbackup`,
        filters: [{ name: "LifeHQ backup", extensions: ["lhqbackup"] }],
      });
      if (!picked) return;
      file = picked;
    }
    await run(async () => {
      const done = await syncApi.backupNow(file);
      const where = done.uploaded ? " and on the server" : "";
      notify.show(`Backed up ${done.files} files (${formatBytes(done.bytes)})${where}`);
      if (done.uploadError) notify.show(`Upload failed: ${done.uploadError}`, "error");
    });
  }

  async function run(work: () => Promise<unknown>) {
    working = true;
    try {
      await work();
    } catch (error) {
      notify.show(String(error), "error");
    }
    working = false;
    await sync.refresh();
    await loadLists();
  }

  // Restoring: pick where to, unlock (with this computer's key, or the passphrase), offer to open.

  async function restore(from: RestoreFrom) {
    const target = await open({
      directory: true,
      title: "Restore into which folder? Pick or make an empty one",
    });
    if (typeof target !== "string") return;
    working = true;
    try {
      let result;
      try {
        result = await syncApi.restore(from, target);
      } catch (error) {
        if (!String(error).includes("needs-passphrase")) throw error;
        const passphrase = await dialog.prompt({
          title: "Backup passphrase",
          body: "This backup was made with another passphrase, or on another computer.",
          confirm: "Restore",
          secret: true,
        });
        if (passphrase === null) return;
        result = await syncApi.restore(from, target, passphrase);
      }
      const openIt = await dialog.confirm({
        title: "Restored",
        body: `${result.files} files are back in ${target}. Open that vault now?`,
        confirm: "Open it",
      });
      if (openIt) {
        await invoke("vault_set_root", { path: target });
        location.reload();
      }
    } catch (error) {
      notify.show(String(error), "error");
    } finally {
      working = false;
    }
  }

  async function restoreFile() {
    const file = await open({
      title: "Choose a backup",
      filters: [{ name: "LifeHQ backup", extensions: ["lhqbackup"] }],
    });
    if (typeof file === "string") await restore({ file });
  }

  /** On a new computer: pick any vault that has backups on the server; its newest backup. */
  async function restoreOtherVault() {
    try {
      const vaults = await syncApi.serverVaults();
      if (!vaults.length) return notify.show("The server has no backups yet", "warn");
      const pick = vaults.length === 1 ? vaults[0] : await choose(vaults);
      if (!pick) return;
      const [newest] = await syncApi.serverBackups(pick.vault);
      if (newest) await restore({ server: { vault: pick.vault, name: newest.name } });
    } catch (error) {
      notify.show(String(error), "error");
    }
  }

  async function choose(vaults: { vault: string; count: number; latest: number }[]) {
    const lines = vaults.map(
      (v, i) => `${i + 1}. ${v.count} backups, newest ${ago(v.latest * 1000)} (${v.vault})`,
    );
    const answer = await dialog.prompt({
      title: "Which vault?",
      body: lines.join("\n"),
      confirm: "Choose",
      placeholder: "Its number, e.g. 1",
    });
    const index = Number(answer) - 1;
    return vaults[index] ?? null;
  }

  const date = (b: BackupFile) =>
    new Date(b.created * 1000).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
</script>

{#if o}
  <Row
    label="Passphrase"
    hint={o.backupKeySet
      ? "Set. Needed to restore on another computer."
      : "Locks every backup. Set it first."}
  >
    <button class:primary={!o.backupKeySet} onclick={setPassphrase}>
      {o.backupKeySet ? "Change…" : "Set…"}
    </button>
  </Row>

  <Row label="Folder" hint={lists?.folder ?? o.backupFolder}>
    {#if desktop}<button onclick={chooseFolder}>Change…</button>{/if}
  </Row>

  <Row
    label="Also on the server"
    hint={o.serverUrl ? "Upload each backup, encrypted." : "Set up a server first."}
  >
    {#if !o.serverUrl}
      <button onclick={() => (ui.settingsCategory = "server")}>Set up…</button>
    {/if}
    <input
      type="checkbox"
      checked={o.toServer}
      disabled={!o.serverUrl}
      onchange={(e) => setOptions({ toServer: e.currentTarget.checked })}
    />
  </Row>

  <Row label="Automatically" hint="While LifeHQ is open or in the tray.">
    <select value={o.schedule} onchange={(e) => setOptions({ schedule: e.currentTarget.value })}>
      <option value="off">Off</option>
      <option value="daily">Every day</option>
      <option value="weekly">Every week</option>
    </select>
  </Row>

  <Row label="Keep" hint="Older ones are deleted, here and on the server.">
    <select value={o.keep} onchange={(e) => setOptions({ keep: Number(e.currentTarget.value) })}>
      {#each [3, 5, 10, 20, 50] as n (n)}<option value={n}>The newest {n}</option>{/each}
      <option value={0}>All of them</option>
    </select>
  </Row>

  <Row
    label="Back up now"
    hint={`Last backup: ${o.lastBackup ? ago(o.lastBackup * 1000) : "never"}.`}
  >
    {#if desktop}<button disabled={working || !o.backupKeySet} onclick={() => backUp(true)}>
        Save as…
      </button>{/if}
    <button class="primary" disabled={working || !o.backupKeySet} onclick={() => backUp()}>
      {working ? "Working…" : "Back up"}
    </button>
  </Row>

  <div class="lists">
    <div class="head">
      <span>Backups</span>
      <span class="actions">
        {#if desktop}<button class="ghost" onclick={restoreFile}>Restore from a file…</button>{/if}
        {#if desktop && o.serverUrl}
          <button class="ghost" onclick={restoreOtherVault}>From another computer…</button>
        {/if}
      </span>
    </div>
    {#each lists?.local ?? [] as backup (backup.name)}
      <div class="item">
        <span>{date(backup)}</span>
        <span class="muted">{formatBytes(backup.size)} · this computer</span>
        {#if desktop && backup.path}
          {@const path = backup.path}
          <button class="ghost" disabled={working} onclick={() => restore({ file: path })}>
            Restore…
          </button>
        {/if}
      </div>
    {/each}
    {#each lists?.server ?? [] as backup (backup.name)}
      <div class="item">
        <span>{date(backup)}</span>
        <span class="muted">{formatBytes(backup.size)} · server</span>
        {#if lists?.vault}
          {@const vault = lists.vault}
          <button
            class="ghost"
            disabled={working}
            onclick={() => restore({ server: { vault, name: backup.name } })}
          >
            Restore…
          </button>
        {/if}
      </div>
    {/each}
    {#if !lists?.local.length && !lists?.server.length}
      <p class="muted small">No backups yet.</p>
    {/if}
    {#if lists?.serverError}<p class="error small">Server: {lists.serverError}</p>{/if}
  </div>
  <p class="muted small note">
    A backup is one encrypted .lhqbackup file: copy it anywhere, and open it on any computer with
    your passphrase. Restoring always goes into an empty folder, so nothing is overwritten.
  </p>
{/if}

<style>
  .lists {
    margin-top: 0.6rem;
    padding: 0.7rem 0.9rem;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.3rem;
    font-weight: 500;
  }
  .actions button {
    font-size: 0.85rem;
    padding: 0.25rem 0.5rem;
  }
  .item {
    display: grid;
    grid-template-columns: 1fr auto auto;
    align-items: center;
    gap: 0.8rem;
    padding: 0.25rem 0;
    font-size: 0.9rem;
  }
  .item button {
    font-size: 0.85rem;
    padding: 0.2rem 0.5rem;
  }
  .small {
    font-size: 0.83rem;
    margin: 0.3rem 0;
  }
  .error {
    color: var(--danger);
  }
  .note {
    margin-top: 0.9rem;
  }
</style>
