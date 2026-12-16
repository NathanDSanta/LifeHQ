<script lang="ts">
  import { SLOT_DEFS, THEMES, themeById, type RoomChoice, type SlotId } from ".";

  /** The room panel: pick the room, then a piece for each place in it. */
  let {
    room,
    onChange,
    onClose,
  }: {
    room: RoomChoice;
    onChange: (room: RoomChoice) => void;
    onClose: () => void;
  } = $props();

  const theme = $derived(themeById(room.theme));

  function pick(slot: SlotId, id: string) {
    onChange({ ...room, picks: { ...room.picks, [slot]: id } });
  }
</script>

<aside class="decorate" aria-label="Room">
  <header>
    <h2>Room</h2>
    <button onclick={onClose} aria-label="Close">×</button>
  </header>
  <div class="scroll">
    <div class="themes">
      {#each THEMES as t (t.id)}
        <button class:on={t.id === theme.id} onclick={() => onChange({ theme: t.id, picks: {} })}>
          <strong>{t.name}</strong>
          <span class="muted">{t.description}</span>
        </button>
      {/each}
    </div>
    {#each SLOT_DEFS as slot (slot.id)}
      <h3>{slot.name}</h3>
      <div class="chips">
        {#each slot.variants as v (v.id)}
          <button
            class:on={(room.picks[slot.id] ?? theme.defaults[slot.id]) === v.id}
            onclick={() => pick(slot.id, v.id)}
          >
            {v.name}
          </button>
        {/each}
      </div>
    {/each}
    <button class="reset" onclick={() => onChange({ theme: theme.id, picks: {} })}>
      Back to this room's own furniture
    </button>
  </div>
</aside>

<style>
  .decorate {
    position: absolute;
    top: 4rem;
    right: 1rem;
    bottom: 1rem;
    width: min(340px, 90vw);
    display: flex;
    flex-direction: column;
    border-radius: 14px;
    border: 1px solid var(--line);
    background: rgb(14 16 34 / 0.88);
    backdrop-filter: blur(12px);
    color: #e8eaf6;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.7rem 0.9rem 0.3rem;
  }
  h2 {
    margin: 0;
    font-size: 1.05rem;
  }
  h3 {
    margin: 0.9rem 0 0.35rem;
    font-size: 0.72rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .scroll {
    overflow-y: auto;
    padding: 0.3rem 0.9rem 0.9rem;
  }
  .themes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.4rem;
  }
  .themes button {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    text-align: left;
    font-size: 0.78rem;
    padding: 0.5rem 0.6rem;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  .chips button {
    border-radius: 999px;
    padding: 0.2rem 0.65rem;
    font-size: 0.78rem;
  }
  button.on {
    border-color: var(--hl);
    color: var(--hl);
  }
  .reset {
    margin-top: 1rem;
    width: 100%;
    font-size: 0.8rem;
  }
</style>
