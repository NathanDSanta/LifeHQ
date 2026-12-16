<script lang="ts">
  import Icon from "../../ui/Icon.svelte";
  import { KINDS, MAX_PETS, kindOf, newPet, type PetLook } from "../pets/look";
  import Tile from "./Tile.svelte";

  /** Up to four pets: pick one at the top, then its animal, coat and size. */
  let {
    pets,
    selected,
    thumbs,
    onPets,
    onSelect,
    onRecord,
  }: {
    pets: PetLook[];
    selected: number;
    /** Pictures by "kind:coat". */
    thumbs: Record<string, string>;
    onPets: (pets: PetLook[]) => void;
    onSelect: (i: number) => void;
    onRecord: () => void;
  } = $props();

  const pet = $derived(pets[selected]);
  const coats = $derived(pet ? kindOf(pet).coats : []);

  function update(patch: Partial<PetLook>) {
    onPets(pets.map((p, i) => (i === selected ? { ...p, ...patch } : p)));
  }

  function add() {
    const next = pets.length;
    onPets([...pets, newPet("dog")]);
    onSelect(next);
  }

  function remove() {
    const next = Math.max(0, selected - 1);
    onPets(pets.filter((_, i) => i !== selected));
    onSelect(next);
  }
</script>

<div class="roster">
  {#each pets as p, i (i)}
    <button class:on={i === selected} onclick={() => onSelect(i)}>
      {kindOf(p).label}
    </button>
  {/each}
  {#if pets.length < MAX_PETS}
    <button class="add" onclick={add}><Icon name="plus" size={14} /> Add</button>
  {/if}
</div>

{#if pet}
  <section class="group">
    <h3>Animal</h3>
    <div class="tiles">
      {#each KINDS as kind (kind.id)}
        <Tile
          label={kind.label}
          image={thumbs[`${kind.id}:own`]}
          on={pet.kind === kind.id}
          onclick={() => update({ kind: kind.id, coat: "own" })}
        />
      {/each}
    </div>
  </section>
  {#if coats.length > 1}
    <section class="group">
      <h3>Coat</h3>
      <div class="tiles">
        {#each coats as coat (coat.id)}
          <Tile
            label={coat.label}
            image={thumbs[`${pet.kind}:${coat.id}`]}
            on={pet.coat === coat.id}
            onclick={() => update({ coat: coat.id })}
          />
        {/each}
      </div>
    </section>
  {/if}
  <section class="group">
    <h3>Size</h3>
    <label class="slider">
      <input
        type="range"
        min="0"
        max="1"
        step="0.01"
        value={pet.size}
        onpointerdown={onRecord}
        oninput={(e) => update({ size: Number(e.currentTarget.value) })}
      />
      <span class="ends"><span>Tiny</span><span>Big</span></span>
    </label>
  </section>
  <button class="remove" onclick={remove}><Icon name="trash" size={14} /> Remove this pet</button>
{:else}
  <p class="muted">No pets yet. Add one to keep your character company.</p>
{/if}

<style>
  .roster {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  .roster button {
    border-radius: 999px;
    padding: 0.3rem 0.8rem;
    font-size: 0.85rem;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }
  .roster button.on {
    background: var(--hl, var(--accent));
    border-color: var(--hl, var(--accent));
    color: #fff;
  }
  .group {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }
  h3 {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
    gap: 0.5rem;
  }
  .slider input {
    accent-color: var(--hl, var(--accent));
    width: 100%;
  }
  .ends {
    display: flex;
    justify-content: space-between;
    font-size: 0.75rem;
    color: var(--muted);
  }
  .remove {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--danger);
  }
</style>
