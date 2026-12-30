<script module lang="ts">
  /** A project's note has pages of its own; the last two need a repository. */
  const PROJECT_TABS = [
    { id: "overview", label: "Overview" },
    { id: "board", label: "Board" },
    { id: "readme", label: "README" },
    { id: "github", label: "GitHub" },
  ] as const;
  type ProjectTab = (typeof PROJECT_TABS)[number]["id"];
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import { fade } from "svelte/transition";
  import { app } from "../app/state.svelte";
  import { noteEntries, openEntries, pickIconAt } from "../app/menus";
  import { noteIndex } from "../app/noteIndex.svelte";
  import Editor from "../editor/Editor.svelte";
  import { github } from "../github/githubStore.svelte";
  import { planner } from "../planner/plannerStore.svelte";
  import { defaultNoteIcon } from "../sidebar/noteIcons";
  import LucideIcon from "../ui/icons/LucideIcon.svelte";
  import { contextMenu, type MenuEntry } from "../ui/menu.svelte";
  import Popover from "../ui/Popover.svelte";
  import { parseNote } from "../vault/frontmatter";
  import ProjectBoard from "../views/ProjectBoard.svelte";
  import RepoColumns from "../views/github/RepoColumns.svelte";
  import { workspace } from "../workspace/workspace.svelte";
  import Backlinks from "./Backlinks.svelte";
  import { addPicture, saveField } from "./contactStore";
  import { feelings } from "./feelings";
  import { unquote } from "./fields";
  import Gallery from "./Gallery.svelte";
  import { noteKind, notePictures } from "./kind";
  import ProjectOverview from "./ProjectOverview.svelte";
  import RepoReadme from "./RepoReadme.svelte";
  import { refreshPicture } from "./instagram";
  import NoteTitle from "./NoteTitle.svelte";
  import Properties from "./Properties.svelte";
  import { noteSummary } from "./summary";
  import { imageUrl } from "./vaultImages";

  /** A note: its title, one grey line of what is known about it, and the writing. */
  let {
    path,
    focused,
    start = "overview",
  }: { path: string; focused: boolean; start?: ProjectTab } = $props();

  const content = $derived(noteIndex.notes.find((n) => n.path === path)?.content ?? "");
  const kind = $derived(noteKind(path, content));
  const summary = $derived(
    noteSummary(path, content, {
      notes: noteIndex.notes,
      plan: planner.plan,
      fixed: planner.fixed,
    }),
  );
  const pictures = $derived(notePictures(path, content));
  const repo = $derived(unquote(parseNote(content).fields.repo ?? ""));
  const cover = $derived(unquote(parseNote(content).fields.banner ?? ""));

  // svelte-ignore state_referenced_locally
  let picked = $state<ProjectTab>(start);
  const tabs = $derived(PROJECT_TABS.slice(0, repo ? 4 : 2));
  /** Which page of a project; every other note has only its writing. */
  const page = $derived(
    kind === "project" && tabs.some((t) => t.id === picked) ? picked : "overview",
  );

  let coverUrl = $state<string | null>(null);
  let photoUrl = $state<string | null>(null);
  let line = $state<HTMLElement>();
  let picker = $state<HTMLInputElement>();
  let details = $state(false);
  let words = $state(0);
  let added = $state(0);
  let dropping = $state(false);

  $effect(() => {
    const image = cover;
    coverUrl = null;
    if (image) void imageUrl(image).then((url) => image === cover && (coverUrl = url));
  });
  $effect(() => {
    const image = pictures && pictures.field !== "banner" ? pictures.current : null;
    photoUrl = null;
    if (image) void imageUrl(image).then((url) => (photoUrl = url));
  });

  onMount(() => {
    if (kind === "person") void refreshPicture(path, content);
  });

  /** Pictures dropped or pasted on the note, or picked: the first becomes its main one. */
  async function take(files: Iterable<File>) {
    if (!pictures) return;
    let main = pictures.field === "banner" || !!pictures.current;
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      const saved = await addPicture(pictures.folder, file);
      if (saved && !main) await saveField(path, pictures.field, saved);
      main = true;
    }
    added++;
  }

  function paste(event: ClipboardEvent) {
    if (!pictures || workspace.activePath !== path || !focused) return;
    const files = [...(event.clipboardData?.files ?? [])];
    if (!files.some((f) => f.type.startsWith("image/"))) return;
    event.preventDefault();
    void take(files);
  }

  function upload(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = "";
    void take(files);
  }

  function menu(event: MouseEvent) {
    const entries: MenuEntry[] = [
      { label: "Properties", icon: "sliders", run: () => (details = true) },
    ];
    if (pictures)
      entries.push({ label: "Add pictures…", icon: "image-plus", run: () => picker?.click() });
    if (cover)
      entries.push({
        label: "Remove the cover",
        icon: "image",
        run: () => saveField(path, "banner", ""),
      });
    if (kind !== "day")
      entries.push({
        label: "Change icon…",
        icon: "shapes",
        run: pickIconAt(event, path, defaultNoteIcon(path)),
      });
    contextMenu.show(event, [...entries, "-", ...openEntries(path), "-", ...noteEntries(path)]);
  }
</script>

<svelte:window onpaste={paste} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="note"
  class:dropping
  class:repo={kind === "repo"}
  class:project={kind === "project"}
  ondragover={(e) =>
    pictures && e.dataTransfer?.types.includes("Files") && (e.preventDefault(), (dropping = true))}
  ondragleave={() => (dropping = false)}
  ondrop={(e) => {
    if (!dropping) return;
    e.preventDefault();
    dropping = false;
    void take([...(e.dataTransfer?.files ?? [])]);
  }}
>
  <div class="page">
    {#if coverUrl}<img class="cover" src={coverUrl} alt="" />{/if}
    <header oncontextmenu={menu}>
      <div class="text">
        <NoteTitle {path} />
        <div class="line" bind:this={line}>
          {#if summary.length}
            <button class="summary" title="Properties" onclick={() => (details = true)}>
              {#each summary as part, i (i)}{#if i}<i>·</i>{/if}{part}{/each}
            </button>
          {/if}
          {#if kind === "board"}
            <button class="link" onclick={() => app.open(path)}>Show as columns</button>
          {:else if kind === "hobbies"}
            <button class="link" onclick={() => app.go("hobbies")}>Edit as cards</button>
          {:else if kind === "day" && !feelings(content).words.length}
            <button class="link quiet" onclick={() => (details = true)}>How did it feel?</button>
          {/if}
        </div>
      </div>
      {#if photoUrl}
        <button class="photo" title="Properties" onclick={() => (details = true)}>
          <img src={photoUrl} alt="" />
        </button>
      {/if}
    </header>
    {#if kind === "project"}
      <div class="sections" role="tablist">
        {#each tabs as t (t.id)}
          <button
            class="ghost"
            role="tab"
            aria-selected={page === t.id}
            onclick={() => (picked = t.id)}
          >
            {t.label}
          </button>
        {/each}
      </div>
    {/if}
    {#if page === "board"}<div in:fade={{ duration: 160 }}><ProjectBoard {path} /></div>
    {:else if page === "readme"}<div in:fade={{ duration: 160 }}><RepoReadme {repo} /></div>
    {:else if page === "github"}<div in:fade={{ duration: 160 }}><RepoColumns {repo} /></div>
    {:else}
      {#if kind === "project"}
        <ProjectOverview
          {path}
          onboard={() => (picked = "board")}
          ongithub={() => (picked = "github")}
          onfollow={() => (details = true)}
        />
      {/if}
      <div class="writing">
        <Editor {path} {focused} bind:words />
        {#if kind === "repo" && repo}<RepoReadme {repo} under />{/if}
        {#if pictures}
          <Gallery
            {path}
            {...pictures}
            reload={added + (github.cache.synced ? Date.parse(github.cache.synced) : 0)}
            onadd={() => picker?.click()}
          />
          <input
            bind:this={picker}
            type="file"
            accept="image/*"
            multiple
            hidden
            onchange={upload}
          />
        {/if}
        <Backlinks {path} />
      </div>
    {/if}
  </div>
  {#if dropping}
    <p class="drop"><LucideIcon name="image-plus" /> Drop to keep it with this note</p>
  {/if}
</div>
{#if words && kind !== "project"}<span class="words">
    {words}
    {words === 1 ? "word" : "words"}
  </span>{/if}

{#if details && line}
  <Popover
    anchor={line}
    width={kind === "repo" ? 440 : 360}
    label="Properties"
    onclose={() => (details = false)}
  >
    <Properties {path} {content} {kind} onphoto={() => picker?.click()} />
  </Popover>
{/if}

<style>
  .note {
    container: note / inline-size;
    height: 100%;
    overflow: auto;
    scrollbar-gutter: stable;
  }
  .page {
    position: relative;
    width: min(680px, 100% - 48px);
    margin: 0 auto;
    padding: 40px 0 64px;
  }
  /* Its README follows: room for a few lines, not a page. */
  .repo :global(.cm-content) {
    padding-bottom: 24px !important;
  }
  .project .page {
    width: min(1120px, 100% - 64px);
  }
  .project .writing {
    max-width: 680px;
  }
  .cover {
    display: block;
    width: 100%;
    height: 176px;
    margin-bottom: 32px;
    border-radius: var(--radius);
    object-fit: cover;
  }
  header {
    display: flex;
    align-items: flex-start;
    gap: 24px;
    margin-bottom: 24px;
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  .line {
    display: flex;
    gap: 12px;
    min-height: 24px;
    margin-top: 4px;
  }
  .summary {
    display: block;
    min-height: 24px;
    margin-left: -6px;
    padding: 2px 6px;
    border-radius: 6px;
    background: none;
    color: var(--muted);
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .summary:hover:not(:disabled) {
    color: var(--soft);
    background: var(--panel-2);
  }
  .summary i {
    padding: 0 6px;
    font-style: normal;
  }
  .line .quiet {
    color: var(--muted);
  }
  .line .link {
    flex: none;
  }
  .photo {
    width: 72px;
    height: 72px;
    padding: 0;
    border-radius: var(--radius);
    overflow: hidden;
  }
  .photo img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .words {
    position: absolute;
    right: 20px;
    bottom: 14px;
    font-size: 12px;
    line-height: 16px;
    color: var(--muted);
    pointer-events: none;
  }
  .drop {
    position: absolute;
    inset: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    border-radius: 18px;
    background: color-mix(in srgb, var(--bg) 80%, transparent);
    box-shadow: inset 0 0 0 2px var(--accent);
    color: var(--accent);
    pointer-events: none;
  }
</style>
