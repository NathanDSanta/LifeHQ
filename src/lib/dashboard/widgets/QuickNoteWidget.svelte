<script lang="ts">
  import { app } from "../../app/state.svelte";
  import { noteIndex } from "../../app/noteIndex.svelte";

  const INBOX = "Inbox.md";
  let text = $state("");
  let saved = $state(false);

  /** Appends a line to Inbox.md, to sort out later. */
  async function capture(event: SubmitEvent) {
    event.preventDefault();
    if (!text.trim() || !app.vault) return;
    const vault = app.vault;
    const before = noteIndex.notes.find((n) => n.path === INBOX)?.content ?? "# Inbox\n\n";
    await vault.save(INBOX, `${before}- ${text.trim()}\n`);
    text = "";
    saved = true;
    setTimeout(() => (saved = false), 1200);
    await noteIndex.reload();
  }
</script>

<form onsubmit={capture}>
  <input placeholder={saved ? "Saved to Inbox ✓" : "Capture a thought…"} bind:value={text} />
</form>

<style>
  form {
    display: grid;
    align-content: center;
    height: 100%;
  }
</style>
