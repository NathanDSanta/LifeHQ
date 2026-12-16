<script lang="ts">
  import { tick } from "svelte";
  import LucideIcon from "./icons/LucideIcon.svelte";
  import { contextMenu, type MenuItem } from "./menu.svelte";

  let box = $state<HTMLElement>();
  let selected = $state(-1);
  let pos = $state({ x: 0, y: 0 });

  const menu = $derived(contextMenu.current);
  const items = $derived((menu?.entries ?? []).filter((e): e is MenuItem => e !== "-"));

  // Open where the pointer is, but keep the whole menu on screen.
  $effect(() => {
    if (!menu) return;
    selected = -1;
    pos = { x: menu.x, y: menu.y };
    void tick().then(() => {
      if (!box) return;
      const { width, height } = box.getBoundingClientRect();
      pos = {
        x: Math.max(4, Math.min(menu.x, window.innerWidth - width - 4)),
        y: Math.max(4, Math.min(menu.y, window.innerHeight - height - 4)),
      };
      box.focus();
    });
  });

  function run(item: MenuItem) {
    contextMenu.close();
    void item.run();
  }

  /** j/k or the arrows move, Enter runs, Esc closes. */
  function onKey(event: KeyboardEvent) {
    if (!menu) return;
    event.stopPropagation();
    const step = { ArrowDown: 1, j: 1, ArrowUp: -1, k: -1 }[event.key];
    if (step) {
      event.preventDefault();
      selected = (selected + step + items.length) % items.length;
    } else if (event.key === "Enter" && items[selected]) {
      event.preventDefault();
      run(items[selected]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      contextMenu.close();
    }
  }
</script>

<svelte:window onkeydowncapture={onKey} onblur={() => contextMenu.close()} />

{#if menu}
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <div
    class="backdrop"
    onclick={() => contextMenu.close()}
    oncontextmenu={(e) => (e.preventDefault(), contextMenu.close())}
  ></div>
  <div
    class="menu"
    role="menu"
    tabindex="-1"
    bind:this={box}
    style:left="{pos.x}px"
    style:top="{pos.y}px"
  >
    {#each menu.entries as entry, i (i)}
      {#if entry === "-"}
        <hr />
      {:else}
        {@const index = items.indexOf(entry)}
        <button
          class="ghost item"
          class:danger={entry.danger}
          class:sel={index === selected}
          role="menuitem"
          onmouseenter={() => (selected = index)}
          onclick={() => run(entry)}
        >
          <span class="icon">
            {#if entry.icon}<LucideIcon name={entry.icon} size={15} />{/if}
          </span>
          <span class="label">{entry.label}</span>
          {#if entry.hint}<span class="hint">{entry.hint}</span>{/if}
        </button>
      {/if}
    {/each}
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
  }
  .menu {
    position: fixed;
    z-index: 61;
    min-width: 13rem;
    max-width: 20rem;
    padding: 0.3rem;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    box-shadow: var(--shadow);
    animation: pop var(--instant) ease-out;
  }
  .menu:focus {
    outline: none;
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: scale(0.98);
    }
  }
  .item {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    width: 100%;
    padding: 0.32rem 0.55rem;
    border: none;
    border-radius: 7px;
    text-align: left;
    font-size: 0.87rem;
  }
  .item.sel {
    background: var(--panel-2);
  }
  .icon {
    display: inline-flex;
    width: 15px;
    color: var(--muted);
  }
  .label {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .hint {
    color: var(--muted);
    font-family: var(--mono);
    font-size: 0.72rem;
  }
  .danger,
  .danger .icon {
    color: var(--danger);
  }
  hr {
    border: none;
    border-top: 1px solid var(--line);
    margin: 0.25rem 0.3rem;
  }
</style>
