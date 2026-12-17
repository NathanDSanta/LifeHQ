<script lang="ts">
  import { onMount } from "svelte";
  import { app } from "../../app/state.svelte";
  import { openExternal } from "../../app/external";
  import { isTauri } from "../../fs/tauriStore";
  import { notify } from "../../cmdline/notify.svelte";
  import LucideIcon from "../../ui/icons/LucideIcon.svelte";
  import { TRIP_MODES } from "../../places/places";
  import { google } from "../../planner/google";
  import { planner } from "../../planner/plannerStore.svelte";
  import type { PlannerSettings, TripRule } from "../../planner/settings";
  import Row from "./Row.svelte";

  const GUIDE = "https://github.com/NathanDSanta/LifeHQ/wiki/Planner#connect-google-calendar";

  const s = $derived(app.settings.planner);
  const g = $derived(planner.google);
  const readable = $derived(planner.calendars.filter((c) => !c.lifehq));
  let clientId = $state("");
  let clientSecret = $state("");
  let connecting = $state(false);

  onMount(() => void planner.refreshGoogle());

  function update(change: Partial<PlannerSettings>) {
    app.updateSettings({ planner: { ...s, ...change } });
  }

  function updateTrip(index: number, change: Partial<TripRule>) {
    update({ trips: s.trips.map((t, i) => (i === index ? { ...t, ...change } : t)) });
  }

  function minutes(event: Event): number {
    return Math.max(0, Math.round(Number((event.currentTarget as HTMLInputElement).value) || 0));
  }

  function words(event: Event): string[] {
    return (event.currentTarget as HTMLInputElement).value
      .split(",")
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean);
  }

  function addTrip() {
    const id = `kind-${Date.now().toString(36)}`;
    update({
      trips: [
        ...s.trips,
        {
          id,
          name: "New kind",
          calendars: [],
          words: [],
          ready: 15,
          mode: "car",
          minutes: 15,
          back: true,
        },
      ],
    });
  }

  function toggleCalendar(id: string, on: boolean) {
    update({ calendars: on ? [...s.calendars, id] : s.calendars.filter((c) => c !== id) });
  }

  async function saveClient() {
    try {
      planner.google = await google.setClient(clientId, clientSecret);
      clientSecret = "";
      notify.show("Saved. Now press Connect.", "info");
    } catch (error) {
      notify.show(String(error), "error");
    }
  }

  async function connect() {
    connecting = true;
    try {
      notify.show("Finish signing in in your browser", "info");
      planner.google = await google.connect();
      await planner.refreshGoogle();
      notify.show("Google Calendar connected", "info");
      void planner.run();
    } catch (error) {
      notify.show(String(error), "error");
    } finally {
      connecting = false;
    }
  }

  async function disconnect() {
    planner.google = await google.disconnect();
    planner.calendars = [];
    notify.show(
      "Google Calendar disconnected; the LifeHQ calendar stays in Google until you delete it there.",
    );
  }
</script>

<h3>Your day</h3>
<Row label="Day starts" hint="Nothing is planned before this.">
  <input
    type="time"
    value={s.dayStart}
    onchange={(e) => update({ dayStart: (e.currentTarget as HTMLInputElement).value })}
  />
</Row>
<Row label="Day ends" hint="…or after this. Things that must happen may use an hour more.">
  <input
    type="time"
    value={s.dayEnd}
    onchange={(e) => update({ dayEnd: (e.currentTarget as HTMLInputElement).value })}
  />
</Row>
<Row label="Break between blocks" hint="Minutes kept free between two things.">
  <input
    type="number"
    min="0"
    max="120"
    value={s.gap}
    onchange={(e) => update({ gap: minutes(e) })}
  />
</Row>
<Row label="Task length" hint="For tasks that don't say (⏱ 2h does).">
  <input
    type="number"
    min="5"
    max="600"
    step="5"
    value={s.taskMinutes}
    onchange={(e) => update({ taskMinutes: minutes(e) || 60 })}
  />
</Row>

<h3>Google Calendar</h3>
{#if !isTauri()}
  <p class="note">The browser preview pretends to be connected, with a made-up uni timetable.</p>
{:else if !g?.connected}
  <p class="note">
    LifeHQ uses your own Google sign-in client: a one-time setup of about 10 minutes.
    <button class="link" onclick={() => openExternal(GUIDE)}>How to make one</button>
  </p>
  <Row label="Client ID" hint="From Google Cloud: a “Desktop app” OAuth client.">
    <input
      type="text"
      bind:value={clientId}
      placeholder="…apps.googleusercontent.com"
      spellcheck="false"
    />
  </Row>
  <Row label="Client secret" hint="Kept on this computer only, never in the vault.">
    <input type="password" bind:value={clientSecret} placeholder={g?.hasClient ? "Saved" : ""} />
  </Row>
  <Row label="Sign in" hint="Opens Google in your browser; LifeHQ makes a “LifeHQ” calendar.">
    <div class="buttons">
      <button disabled={!clientId.trim() || !clientSecret.trim()} onclick={saveClient}>
        Save client
      </button>
      <button class="primary" disabled={!g?.hasClient || connecting} onclick={connect}>
        {connecting ? "Waiting for Google…" : "Connect"}
      </button>
    </div>
  </Row>
{/if}
{#if g?.connected}
  <Row label="Plan around" hint="The calendars with your timetable and appointments.">
    <div class="calendars">
      {#each readable as calendar (calendar.id)}
        <label>
          <input
            type="checkbox"
            checked={s.calendars.includes(calendar.id) || (!isTauri() && !s.calendars.length)}
            onchange={(e) =>
              toggleCalendar(calendar.id, (e.currentTarget as HTMLInputElement).checked)}
          />
          <i style:background={calendar.color}></i>
          {calendar.name}
        </label>
      {:else}
        <span class="note">No calendars found.</span>
      {/each}
    </div>
  </Row>
  {#if isTauri()}
    <Row
      label="This computer writes the plan"
      hint="Turn it on for one computer only, so they don't take turns."
    >
      <input
        type="checkbox"
        checked={g.writes}
        onchange={async (e) => {
          planner.google = await google.setWrite((e.currentTarget as HTMLInputElement).checked);
          void planner.run();
        }}
      />
    </Row>
    <Row label="Disconnect" hint="Signs out; the LifeHQ calendar stays in Google.">
      <button onclick={disconnect}>Disconnect</button>
    </Row>
  {/if}
{/if}

<h3>Trips</h3>
<p class="note">
  Kinds of events and the time around them. An event is a kind when it's in one of its calendars, or
  its title has one of its words. A place note's own “getting there” wins.
</p>
{#each s.trips as trip, i (trip.id)}
  <div class="trip">
    <div class="trip-row">
      <input
        class="name"
        value={trip.name}
        onchange={(e) => updateTrip(i, { name: (e.currentTarget as HTMLInputElement).value })}
      />
      <button
        class="ghost icon"
        title="Remove this kind"
        onclick={() => update({ trips: s.trips.filter((_, j) => j !== i) })}
      >
        <LucideIcon name="trash-2" size={14} />
      </button>
    </div>
    <div class="trip-grid">
      <label>
        Words in the title
        <input
          value={trip.words.join(", ")}
          placeholder="uni, class, lab"
          onchange={(e) => updateTrip(i, { words: words(e) })}
        />
      </label>
      <label>
        Calendar
        <select
          value={trip.calendars[0] ?? ""}
          onchange={(e) => {
            const value = (e.currentTarget as HTMLSelectElement).value;
            updateTrip(i, { calendars: value ? [value] : [] });
          }}
        >
          <option value="">Any</option>
          {#each readable as calendar (calendar.id)}<option value={calendar.id}>
              {calendar.name}
            </option>{/each}
        </select>
      </label>
      <label>
        Get ready (min)
        <input
          type="number"
          min="0"
          value={trip.ready}
          onchange={(e) => updateTrip(i, { ready: minutes(e) })}
        />
      </label>
      <label>
        By
        <select
          value={trip.mode}
          onchange={(e) =>
            updateTrip(i, {
              mode: (e.currentTarget as HTMLSelectElement).value as TripRule["mode"],
            })}
        >
          <option value="none">No trip</option>
          {#each TRIP_MODES as mode (mode)}<option value={mode}>{mode}</option>{/each}
        </select>
      </label>
      <label>
        Trip (min)
        <input
          type="number"
          min="0"
          value={trip.minutes}
          disabled={trip.mode === "none"}
          onchange={(e) => updateTrip(i, { minutes: minutes(e) })}
        />
      </label>
      <label class="inline">
        <input
          type="checkbox"
          checked={trip.back}
          onchange={(e) => updateTrip(i, { back: (e.currentTarget as HTMLInputElement).checked })}
        />
        Trip back home too
      </label>
    </div>
  </div>
{/each}
<button class="add" onclick={addTrip}><LucideIcon name="route" size={14} /> Add a kind</button>

<style>
  h3 {
    margin: 1.4rem 0 0.2rem;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--muted);
  }
  h3:first-child {
    margin-top: 0;
  }
  .note {
    margin: 0.2rem 0 0.5rem;
    font-size: 0.86rem;
    color: var(--muted);
  }
  .link {
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent);
  }
  .buttons {
    display: flex;
    gap: 0.4rem;
  }
  input[type="number"] {
    width: 5.5rem;
  }
  .calendars {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    align-items: flex-start;
  }
  .calendars label {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.9rem;
  }
  .calendars i {
    width: 0.7rem;
    height: 0.7rem;
    border-radius: 3px;
  }
  .trip {
    padding: 0.7rem 0.8rem;
    margin: 0.5rem 0;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
  }
  .trip-row {
    display: flex;
    gap: 0.4rem;
    margin-bottom: 0.5rem;
  }
  .trip-row .name {
    flex: 1;
    font-weight: 600;
  }
  .trip-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem 0.75rem;
  }
  .trip-grid label {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    font-size: 0.78rem;
    color: var(--muted);
  }
  .trip-grid label.inline {
    flex-direction: row;
    align-items: center;
    gap: 0.4rem;
    color: var(--text);
    font-size: 0.85rem;
  }
  .trip-grid input:not([type="checkbox"]),
  .trip-grid select {
    width: 100%;
  }
  .icon {
    padding: 0.3rem;
  }
  .add {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    margin-top: 0.3rem;
  }
</style>
