<script lang="ts">
  import {
    MAX_PETS,
    SPECIES,
    STYLES,
    speciesLabel,
    type PetLook,
    type Species,
  } from "../pets/look";
  import Icon from "../../ui/Icon.svelte";

  /** Pick up to four pets, each with a species and a style. */
  let { pets, onChange }: { pets: PetLook[]; onChange: (p: PetLook[]) => void } = $props();

  function update(i: number, patch: Partial<PetLook>) {
    onChange(pets.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  }

  function setSpecies(i: number, species: Species) {
    update(i, { species, style: STYLES[species][0].id });
  }

  const add = () => onChange([...pets, { species: "dog", style: "shiba" }]);
  const remove = (i: number) => onChange(pets.filter((_, j) => j !== i));
</script>

<div class="pets">
  {#each pets as pet, i (i)}
    <div class="pet">
      <div class="head">
        <strong>Pet {i + 1}</strong>
        <button class="icon" title="Remove" aria-label="Remove pet" onclick={() => remove(i)}>
          <Icon name="trash" size={14} />
        </button>
      </div>
      <div class="chips">
        {#each SPECIES as s (s)}
          <button class:on={pet.species === s} onclick={() => setSpecies(i, s)}>
            {speciesLabel(s)}
          </button>
        {/each}
      </div>
      <div class="chips">
        {#each STYLES[pet.species] as style (style.id)}
          <button
            class="style"
            class:on={pet.style === style.id}
            onclick={() => update(i, { style: style.id })}
          >
            <i style:background={style.base} style:border-color={style.accent}></i>
            {style.label}
          </button>
        {/each}
      </div>
    </div>
  {/each}
  {#if pets.length < MAX_PETS}
    <button class="add" onclick={add}><Icon name="plus" size={14} /> Add a pet</button>
  {/if}
  {#if !pets.length}<p class="muted">No pets. Your character is all alone.</p>{/if}
</div>

<style>
  .pets {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }
  .pet {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    padding: 0.6rem;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  .chips button {
    padding: 0.2rem 0.55rem;
    font-size: 0.82rem;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .chips button.on {
    background: var(--hl, var(--accent));
    border-color: var(--hl, var(--accent));
    color: #fff;
  }
  .style i {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    border: 3px solid;
  }
  .icon {
    padding: 0.2rem 0.4rem;
  }
  .add {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    align-self: flex-start;
  }
</style>
