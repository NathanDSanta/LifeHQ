<script lang="ts">
  import Icon from "../../ui/Icon.svelte";
  import {
    COLLAR_COLORS,
    MAX_PETS,
    SPECIES,
    STYLES,
    newPet,
    speciesLabel,
    wearsCollar,
    type PetLook,
  } from "../pets/look";
  import Swatches from "./Swatches.svelte";
  import Tile from "./Tile.svelte";

  /** Up to four pets: pick one at the top, then its species, look, size and collar. */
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
    /** Pictures by "species:style". */
    thumbs: Record<string, string>;
    onPets: (pets: PetLook[]) => void;
    onSelect: (i: number) => void;
    onRecord: () => void;
  } = $props();

  const pet = $derived(pets[selected]);

  function update(patch: Partial<PetLook>) {
    onPets(pets.map((p, i) => (i === selected ? { ...p, ...patch } : p)));
  }

  function add() {
    onPets([...pets, newPet("dog")]);
    onSelect(pets.length);
  }

  function remove() {
    onPets(pets.filter((_, i) => i !== selected));
    onSelect(Math.max(0, selected - 1));
  }
</script>

<div class="roster">
  {#each pets as p, i (i)}
    <button class:on={i === selected} onclick={() => onSelect(i)}>
      {speciesLabel(p.species)}
    </button>
  {/each}
  {#if pets.length < MAX_PETS}
    <button class="add" onclick={add}><Icon name="plus" size={14} /> Add</button>
  {/if}
</div>

{#if pet}
  <section class="group">
    <h3>Species</h3>
    <div class="tiles">
      {#each SPECIES as s (s)}
        <Tile
          label={speciesLabel(s)}
          image={thumbs[`${s}:${STYLES[s][0].id}`]}
          on={pet.species === s}
          onclick={() => update({ species: s, style: STYLES[s][0].id })}
        />
      {/each}
    </div>
  </section>
  <section class="group">
    <h3>{pet.species === "dog" ? "Breed" : "Coat"}</h3>
    <div class="tiles">
      {#each STYLES[pet.species] as style (style.id)}
        <Tile
          label={style.label}
          image={thumbs[`${pet.species}:${style.id}`]}
          on={pet.style === style.id}
          onclick={() => update({ style: style.id })}
        />
      {/each}
    </div>
  </section>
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
  {#if wearsCollar(pet.species)}
    <section class="group">
      <h3>Collar</h3>
      <Swatches
        palette={COLLAR_COLORS}
        value={pet.collar}
        none
        onPick={(c) => update({ collar: c })}
      />
    </section>
  {/if}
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
