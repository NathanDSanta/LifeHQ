# Character kit builder

Builds `public/character`: the bodies, clothes, hair, face pictures and
animations the hub character is made of. You only need this to change the kit;
the built kit is committed.

## Sources

- [Decentraland avatar assets](https://github.com/decentraland/avatar-assets), Apache-2.0.
  Clone it and use its `assets/base-avatars` folder. The seasonal clothes come from its
  `assets/xmas_2019`, `assets/xmas_2020` and `assets/halloween_2019` folders.
- [Quaternius Universal Animation Library](https://quaternius.com) 1 and 2, CC0.
  Use the `Unreal-Godot/UAL1.glb` and `UAL2.glb` files.

## Build

```sh
cd tools/character
npm install
node build.mjs --dcl <avatar-assets>/assets/base-avatars --seasonal <avatar-assets>/assets \
  --ual1 <UAL1.glb> --ual2 <UAL2.glb>
```

It writes `catalog.json` (every style and its colour variants), `parts/*.glb`,
`tex/` and `thumbs/` (WebP pictures) and `anims/<body>.json` (animations baked
for each body).

## How it works

- **One skeleton.** Every item is skinned to the same body bones, so the app
  rebinds each item to the body's bones by name (`src/lib/hub/avatar/avatar.ts`).
- **Hiding.** Tops, bottoms and shoes hide the body regions under them, so skin
  never pokes through.
- **Seasons.** `seasons.json` lists the seasonal items to add and which season each
  garment suits; the creator filters on it. A hat that hides the hair, or a suit that
  includes trousers, takes over those slots (`replaces` in the catalog).
- **Colours.** Skin, hair, eyes and lips are tinted in the app; clothes keep
  their own textures.
- **Animations.** `anims.mjs` maps the Quaternius bone names to the Decentraland
  ones and copies each bone's rotation relative to the T-pose, then bakes the
  result at 24 fps.

To add an animation, add a line to `CLIPS` in `anims.mjs` and run the build.
