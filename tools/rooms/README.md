# Room and pet builders

Build `public/rooms` (furniture and scenery) and `public/pets` (the animals)
from free asset packs. You only need this to add or change models; the built
files are committed.

## Sources (all CC0)

- [KayKit Furniture Bits](https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0) by Kay Lousberg: use its `Assets/gltf` folder.
- [Kenney](https://kenney.nl/assets) kits: Furniture, Nature, Holiday, Space Station, Space, Survival,
  Fantasy Town, Graveyard and Cube Pets, each in its own folder (`furniture`, `nature`, `cube-pets`...)
  inside one folder.
- [Free Low-Poly Animals](https://github.com/Vuena/free-low-poly-animals-cc0) by Vuena: use its `GLB` folder.

## Build

```sh
cd tools/rooms
npm install
node build.mjs --kenney <kenney folder> --kaykit <KayKit gltf folder>
node pets.mjs --kenney <kenney folder> --vuena <Vuena GLB folder>
```

- `models.json` lists the furniture taken from each pack. A model becomes
  `public/rooms/<pack>-<model>.glb`; the pack's scale to metres is in
  `src/lib/hub/rooms/models.ts`.
- `pets.json` lists the animals and the animations that are kept.

To put a new model in a room, add it to `models.json`, run the build, then use
it in a piece in `src/lib/hub/rooms/catalog.ts`. To add a pet, add it to
`pets.json` and to `KINDS` in `src/lib/hub/pets/look.ts`.
