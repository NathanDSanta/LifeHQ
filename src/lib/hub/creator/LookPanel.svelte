<script lang="ts">
  import { findVariant, kitUrl, type Catalog } from "../avatar/kit";
  import { BODIES, OPTIONAL, type AvatarLook, type Slot } from "../avatar/look";
  import type { Section, View } from "./sections";
  import Swatches from "./Swatches.svelte";
  import Tile from "./Tile.svelte";

  /** The option groups of one creator page: picture tiles, colour dots and sliders. */
  let {
    section,
    look,
    kit,
    thumbs,
    onChange,
    onRecord,
    onFocus,
  }: {
    section: Section;
    look: AvatarLook;
    kit: Catalog | null;
    /** Rendered pictures, e.g. "body:female". */
    thumbs: Record<string, string>;
    onChange: (patch: Partial<AvatarLook>) => void;
    /** Called before a slider drag, so Undo goes back to before it. */
    onRecord: () => void;
    onFocus: (view: View) => void;
  } = $props();

  const picture = (path: string | null) => (path ? kitUrl(path) : undefined);

  function wear(slot: Slot, id: string | undefined, view: View) {
    onRecord();
    const outfit = { ...look.outfit };
    if (id) outfit[slot] = id;
    else delete outfit[slot];
    onChange({ outfit });
    onFocus(view);
  }
</script>

{#each section.groups as group (group.label + group.kind)}
  <section class="group">
    <h3>{group.label}</h3>
    {#if group.kind === "body"}
      <div class="tiles">
        {#each BODIES as body (body)}
          <Tile
            label={body === "female" ? "Female" : "Male"}
            image={thumbs[`body:${body}`]}
            on={look.body === body}
            onclick={() => {
              onRecord();
              onChange({ body });
              onFocus("full");
            }}
          />
        {/each}
      </div>
    {:else if group.kind === "slot"}
      {@const styles = kit?.slots[group.slot] ?? []}
      {@const worn = findVariant(styles, look.outfit[group.slot])}
      <div class="tiles">
        {#if OPTIONAL.includes(group.slot)}
          <Tile
            label="None"
            still
            on={!worn}
            onclick={() => wear(group.slot, undefined, group.view)}
          />
        {/if}
        {#each styles as style (style.id)}
          <Tile
            label={style.name}
            image={picture(style.variants[0].thumb)}
            on={worn?.style === style}
            onclick={() => wear(group.slot, style.variants[0].id, group.view)}
          />
        {/each}
      </div>
      {#if worn && worn.style.variants.length > 1}
        <h4>Colours</h4>
        <div class="tiles small">
          {#each worn.style.variants as v (v.id)}
            <Tile
              label={v.name}
              image={picture(v.thumb)}
              on={worn.variant === v}
              onclick={() => wear(group.slot, v.id, group.view)}
            />
          {/each}
        </div>
      {/if}
    {:else if group.kind === "face"}
      <div class="tiles">
        {#each kit?.face[group.part] ?? [] as p, i (p.id)}
          <Tile
            label={`${group.label} ${i + 1}`}
            image={picture(p.thumb)}
            on={look.face[group.part] === p.id}
            onclick={() => {
              onRecord();
              onChange({ face: { ...look.face, [group.part]: p.id } });
              onFocus(group.view);
            }}
          />
        {/each}
      </div>
    {:else if group.kind === "colors"}
      <Swatches
        palette={group.palette}
        value={look[group.field]}
        onPick={(c) => {
          onRecord();
          onChange({ [group.field]: c });
        }}
      />
    {:else}
      {#each group.fields.filter((f) => !f.only || f.only === look.body) as s (s.field)}
        <label class="slider">
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={look[s.field]}
            onpointerdown={onRecord}
            onkeydown={onRecord}
            oninput={(e) => onChange({ [s.field]: Number(e.currentTarget.value) })}
          />
          <span class="ends"><span>{s.low}</span><span>{s.high}</span></span>
        </label>
      {/each}
    {/if}
  </section>
{/each}

<style>
  .group {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }
  h3,
  h4 {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
  }
  h4 {
    font-size: 0.66rem;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
    gap: 0.5rem;
  }
  .tiles.small {
    grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
  }
  .slider {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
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
</style>
