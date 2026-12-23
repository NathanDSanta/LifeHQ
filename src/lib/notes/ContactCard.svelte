<script lang="ts">
  import { openExternal } from "../app/external";
  import { noteTitle } from "../fs/path";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { CONTACT_FIELDS, instagramUrl, readContact } from "./contact";
  import { saveField } from "./contactStore";
  import RelationshipKnob from "./RelationshipKnob.svelte";

  /** A person's details, behind the grey line of their note. */
  let { path, content, onphoto }: { path: string; content: string; onphoto: () => void } = $props();

  const contact = $derived(readContact(path, content));
  const instagram = $derived(instagramUrl(contact.instagram));

  function edit(key: (typeof CONTACT_FIELDS)[number]["key"], value: string) {
    const fallback = key === "name" ? noteTitle(path) : "";
    if (value.trim() !== (contact[key] || fallback)) void saveField(path, key, value);
  }
</script>

<dl class="props">
  {#each CONTACT_FIELDS as field (field.key)}
    <dt><label for="c-{field.key}">{field.label}</label></dt>
    <dd>
      <input
        id="c-{field.key}"
        value={contact[field.key]}
        placeholder={field.placeholder}
        onchange={(e) => edit(field.key, e.currentTarget.value)}
      />
      {#if field.key === "instagram" && instagram}
        <button
          class="ghost icon"
          title="Open their Instagram"
          onclick={() => openExternal(instagram)}
        >
          <LucideIcon name="external-link" />
        </button>
      {/if}
    </dd>
  {/each}
  <dt>Closeness</dt>
  <dd class="knob">
    <RelationshipKnob
      value={contact.relationship}
      onchange={(v) => saveField(path, "relationship", String(v))}
    />
    <span class="muted small">Drag up or down</span>
  </dd>
</dl>
{#if !contact.photo}
  <button class="ghost photo" onclick={onphoto}>
    <LucideIcon name="image-plus" /> Add a picture
  </button>
{/if}

<style>
  .knob {
    gap: 12px;
    padding: 8px 10px 0;
  }
  .photo {
    width: 100%;
    margin-top: 12px;
  }
</style>
