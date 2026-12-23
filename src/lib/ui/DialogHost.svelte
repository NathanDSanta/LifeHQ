<script lang="ts">
  import { tick } from "svelte";
  import { fade } from "svelte/transition";
  import { dialog } from "./dialog.svelte";
  import { grow } from "./motion";

  let field = $state<HTMLInputElement>();
  let text = $state("");

  const ask = $derived(dialog.current);
  const needsText = $derived(ask?.typeToConfirm !== undefined || ask?.input !== undefined);
  const ready = $derived(
    !!ask && (ask.typeToConfirm === undefined || text.trim() === ask.typeToConfirm),
  );

  $effect(() => {
    if (!ask) return;
    text = ask.input ?? "";
    void tick().then(() => {
      field?.focus();
      // Select the name without its extension, like a file manager does.
      const dot = text.lastIndexOf(".");
      field?.setSelectionRange(0, dot > 0 ? dot : text.length);
    });
  });

  function submit() {
    if (!ready) return;
    dialog.answer(ask?.input !== undefined ? text.trim() : "yes");
  }

  function onKey(event: KeyboardEvent) {
    if (!ask) return;
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      dialog.answer(null);
    } else if (event.key === "Enter") {
      event.preventDefault();
      submit();
    }
  }
</script>

<svelte:window onkeydowncapture={onKey} />

{#if ask}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div
    class="backdrop"
    transition:fade={{ duration: 120 }}
    onclick={() => dialog.answer(null)}
  ></div>
  <div class="dialog float" role="dialog" aria-modal="true" aria-label={ask.title} transition:grow>
    <h2>{ask.title}</h2>
    {#if ask.body}<p class="muted">{ask.body}</p>{/if}
    {#if ask.code}<code class="code">{ask.code}</code>{/if}
    {#if ask.typeToConfirm !== undefined}
      <p class="muted">Type <strong>{ask.typeToConfirm}</strong> to confirm.</p>
    {/if}
    {#if needsText}
      <input
        bind:this={field}
        bind:value={text}
        type={ask.secret ? "password" : "text"}
        placeholder={ask.placeholder}
        spellcheck="false"
      />
    {/if}
    <div class="buttons">
      <button class="ghost" onclick={() => dialog.answer(null)}>Cancel</button>
      <button
        class:primary={!ask.danger}
        class:destroy={ask.danger}
        disabled={!ready}
        onclick={submit}
      >
        {ask.confirm}
      </button>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 70;
    background: rgb(0 0 0 / 0.35);
  }
  .dialog {
    position: fixed;
    z-index: 71;
    top: 24vh;
    left: 0;
    right: 0;
    margin: 0 auto;
    width: min(400px, calc(100vw - 32px));
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  p {
    white-space: pre-line;
  }
  .code {
    display: block;
    padding: 12px;
    border-radius: var(--radius-sm);
    line-height: 22px;
    word-break: break-all;
    user-select: all;
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 4px;
  }
  .destroy {
    background: var(--danger);
    color: #1b0d0e;
    font-weight: 500;
  }
  :global([data-theme="light"]) .destroy {
    color: #fff;
  }
</style>
