<script lang="ts">
  import { tick } from "svelte";
  import { dialog } from "./dialog.svelte";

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
  <div class="backdrop" onclick={() => dialog.answer(null)}></div>
  <div class="dialog card" role="dialog" aria-modal="true" aria-label={ask.title}>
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
      <button onclick={() => dialog.answer(null)}>Cancel</button>
      <button
        class:primary={!ask.danger}
        class:danger={ask.danger}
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
    top: 22vh;
    left: 50%;
    transform: translateX(-50%);
    width: min(26rem, 92vw);
    padding: 1.1rem 1.2rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    animation: pop var(--quick) ease-out;
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: translate(-50%, -6px);
    }
  }
  h2 {
    margin: 0;
    font-size: 1.05rem;
  }
  p {
    margin: 0;
    font-size: 0.9rem;
    white-space: pre-line;
  }
  .code {
    display: block;
    padding: 0.6rem 0.7rem;
    border-radius: var(--radius-sm);
    background: var(--panel-2);
    font-family: var(--mono);
    font-size: 0.85rem;
    line-height: 1.6;
    word-break: break-all;
    user-select: all;
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 0.3rem;
  }
  button.danger {
    background: var(--danger);
    border-color: var(--danger);
    color: #fff;
  }
  button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
</style>
