<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { open } from "@tauri-apps/plugin-dialog";
  import { app } from "../../app/state.svelte";
  import { isTauri } from "../../fs/tauriStore";
  import Row from "./Row.svelte";

  const desktop = isTauri();
  const profile = $derived(app.settings.profile);

  async function chooseVault() {
    const folder = await open({ directory: true, title: "Choose your vault folder" });
    if (typeof folder !== "string") return;
    await invoke("vault_set_root", { path: folder });
    location.reload(); // simplest way to reload every view from the new vault
  }
</script>

<Row label="Vault name" hint="Shown in the sidebar and the window title.">
  <input
    type="text"
    value={app.settings.vaultName}
    placeholder={app.vaultName}
    onchange={(e) => app.updateSettings({ vaultName: e.currentTarget.value.trim() })}
  />
</Row>

<Row label="Vault folder" hint={desktop ? app.rootPath : "The browser preview uses a demo vault."}>
  {#if desktop}<button onclick={chooseVault}>Change…</button>{/if}
</Row>

<Row label="Your name" hint="Its first letter is on your profile button, top right.">
  <input
    type="text"
    value={profile.name}
    placeholder="Your name"
    onchange={(e) =>
      app.updateSettings({ profile: { ...profile, name: e.currentTarget.value.trim() } })}
  />
</Row>
