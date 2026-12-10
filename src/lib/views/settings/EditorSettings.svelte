<script lang="ts">
  import { app } from "../../app/state.svelte";
  import type { Settings } from "../../app/settings";
  import Row from "./Row.svelte";

  const set = (patch: Partial<Settings>) => app.updateSettings(patch);
</script>

<Row label="Vim mode" hint="Off: every shortcut becomes a Ctrl shortcut.">
  <input
    type="checkbox"
    checked={app.settings.vimMode}
    onchange={(e) => set({ vimMode: e.currentTarget.checked })}
  />
</Row>

<Row label="Line numbers">
  <select
    value={app.settings.lineNumbers}
    onchange={(e) => set({ lineNumbers: e.currentTarget.value as Settings["lineNumbers"] })}
  >
    <option value="relative">Relative (set rnu)</option>
    <option value="absolute">Absolute</option>
    <option value="off">Off</option>
  </select>
</Row>
