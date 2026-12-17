// Checks that the 2D app never loads Three.js: the 3D hub must stay in chunks of its own.
// Run after `vite build --manifest` (npm run check:bundle does both).
import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync("dist/.vite/manifest.json", "utf8"));
// Class names that only exist inside Three.js; minifiers keep them in error messages.
const THREE_MARKERS = ["WebGLRenderer", "BufferGeometry"];

/** Every chunk the given entry loads up front (static imports only). */
function staticClosure(key, seen = new Set()) {
  if (seen.has(key)) return seen;
  seen.add(key);
  for (const next of manifest[key]?.imports ?? []) staticClosure(next, seen);
  return seen;
}

const offenders = [];
for (const key of staticClosure("src/App.svelte")) {
  const code = readFileSync(`dist/${manifest[key].file}`, "utf8");
  if (THREE_MARKERS.some((m) => code.includes(m))) offenders.push(manifest[key].file);
}

if (offenders.length) {
  console.error(`The 2D app loads Three.js through: ${offenders.join(", ")}`);
  console.error(
    "Import hub code lazily (import()) or move plain data out of modules that use three.",
  );
  process.exit(1);
}
console.log("2D app chunks contain no Three.js.");

// The hub and the companion run in the hub process (`lifehq --hub`), which registers
// its own commands. They share the app's notes and settings code, so every app
// command their chunks name must be registered there too, or the window stays black.
const registered = (file) => {
  const source = readFileSync(file, "utf8");
  const start = source.indexOf("generate_handler![");
  const list = source.slice(start, source.indexOf("]", start));
  return new Set([...list.matchAll(/\w+::(\w+)/g)].map((m) => m[1]));
};
const appCommands = registered("src-tauri/src/lib.rs");
const hubCommands = registered("src-tauri/src/hub_child.rs");
// Named in code the hub loads, but only ever called from the app's own windows: the music
// player lives in the main window, and the hub window plays through its remote (bridge events).
const APP_ONLY = new Set(["music_scan", "youtube_control"]);

/** Every chunk the window root can load, now or later. The page's entry chunk lazily
 * loads every window's root; only its code counts, not the other windows. */
function fullClosure(key, seen = new Set()) {
  if (seen.has(key)) return seen;
  seen.add(key);
  const chunk = manifest[key] ?? {};
  const lazy = chunk.isEntry ? [] : (chunk.dynamicImports ?? []);
  for (const next of [...(chunk.imports ?? []), ...lazy]) fullClosure(next, seen);
  return seen;
}

const missing = new Set();
for (const entry of ["src/HubWindow.svelte", "src/Companion.svelte"]) {
  if (!manifest[entry]) {
    console.error(`${entry} is not in the build manifest.`);
    process.exit(1);
  }
  for (const key of fullClosure(entry)) {
    const code = readFileSync(`dist/${manifest[key].file}`, "utf8");
    for (const [, name] of code.matchAll(/["'`]([a-z][a-z0-9_]*)["'`]/g)) {
      if (appCommands.has(name) && !hubCommands.has(name) && !APP_ONLY.has(name)) {
        missing.add(name);
      }
    }
  }
}
if (missing.size) {
  console.error(`The hub window can call commands its process lacks: ${[...missing].join(", ")}`);
  console.error(
    "Register them in src-tauri/src/hub_child.rs, or list them as app-only in this script.",
  );
  process.exit(1);
}
console.log("The hub process has every command the hub and companion windows call.");
