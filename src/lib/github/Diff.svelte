<script lang="ts">
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import type { DiffFile } from "./diff";

  /** Changed files, each folding under its name. Long ones start closed. */
  let { files, only = false }: { files: DiffFile[]; only?: boolean } = $props();

  const LONG = 400;
  let toggled = $state<Record<string, boolean>>({});
  const isOpen = (f: DiffFile) => toggled[f.name] ?? f.lines.length <= LONG;
  const SIGN = { add: "+", del: "-", same: " ", hunk: "" };
</script>

{#each files as file (file.name)}
  <section>
    <button
      class="ghost head"
      class:still={only}
      aria-expanded={isOpen(file)}
      onclick={() => (toggled[file.name] = !isOpen(file))}
    >
      <span class="turn" class:open={isOpen(file)}>
        <LucideIcon name="chevron-right" size={14} />
      </span>
      <span class="name">
        {#if file.from && file.from !== file.name}<i>{file.from} to </i>{/if}{file.name}
      </span>
      {#if file.added}<span class="plus">+{file.added}</span>{/if}
      {#if file.removed}<span class="minus">−{file.removed}</span>{/if}
    </button>
    {#if isOpen(file)}
      {#if file.note}
        <p class="muted small">{file.note}</p>
      {:else}
        <div class="code">
          <table>
            <tbody>
              {#each file.lines as line, i (i)}
                <tr class={line.kind}>
                  <td class="n">{line.old ?? ""}</td>
                  <td class="n">{line.new ?? ""}</td>
                  <td class="sign">{SIGN[line.kind]}</td>
                  <td class="text">{line.text}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    {/if}
  </section>
{:else}
  <p class="muted">No files changed</p>
{/each}

<style>
  section {
    margin-bottom: 8px;
    border-radius: var(--radius-sm);
    box-shadow: 0 0 0 1px var(--line);
    overflow: hidden;
  }
  .head {
    width: 100%;
    height: 36px;
    justify-content: flex-start;
    border-radius: 0;
    font-size: 13px;
  }
  .head:active:not(:disabled) {
    transform: none;
  }
  .name {
    flex: 1;
    min-width: 0;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text);
  }
  i {
    font-style: normal;
    color: var(--muted);
  }
  .turn {
    display: inline-flex;
    transition: transform var(--quick);
  }
  .turn.open {
    transform: rotate(90deg);
  }
  .plus {
    color: var(--good);
  }
  .minus {
    color: var(--danger);
  }
  p {
    padding: 4px 12px 12px 34px;
  }
  .code {
    overflow-x: auto;
    border-top: 1px solid var(--line);
  }
  table {
    min-width: 100%;
    border-collapse: collapse;
    font: 12px/20px var(--mono);
  }
  td {
    padding: 0;
    white-space: pre;
    tab-size: 4;
  }
  .n {
    width: 1px;
    min-width: 40px;
    padding: 0 8px;
    text-align: right;
    color: var(--muted);
    user-select: none;
  }
  .sign {
    width: 1px;
    padding: 0 4px 0 8px;
    color: var(--muted);
    user-select: none;
  }
  .text {
    padding-right: 16px;
  }
  .add {
    background: color-mix(in srgb, var(--good) 12%, transparent);
  }
  .del {
    background: color-mix(in srgb, var(--danger) 12%, transparent);
  }
  .add .sign {
    color: var(--good);
  }
  .del .sign {
    color: var(--danger);
  }
  .hunk td {
    height: 24px;
    background: var(--panel-2);
    color: var(--muted);
  }
</style>
