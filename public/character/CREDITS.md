# Character kit credits

## Bodies, clothes, hair, accessories and face pictures

From the [Decentraland avatar assets](https://github.com/decentraland/avatar-assets): `assets/base-avatars`, plus
the winter and autumn pieces picked from `assets/xmas_2019`, `assets/xmas_2020` and `assets/halloween_2019`
(listed in `tools/character/seasons.json`).

    Copyright 2019 Metaverse Holdings Ltd.
    Licensed under the Apache License, Version 2.0 (see LICENSE-APACHE-2.0.txt).

Changed for LifeHQ by `tools/character/build.mjs`: the models were stripped of
unused nodes and compressed with meshopt, textures were resized and converted
to WebP, colour versions of the same item were grouped together, and each
garment was tagged with the seasons it suits.

## Animations

From the [Quaternius Universal Animation Library](https://quaternius.com) 1 and 2,
by Quaternius, released under CC0 1.0 (public domain). They were retargeted onto
the Decentraland skeleton by `tools/character/anims.mjs`.
