<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import Row from "./Row.svelte";

  const companion = (action: "open" | "close") => invoke(`companion_${action}`);
</script>

<Row label="Desktop companion" hint="Your room floats on the desktop while you work.">
  <button onclick={() => companion("open")}>Show</button>
  <button onclick={() => companion("close")}>Hide</button>
</Row>
