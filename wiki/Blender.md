# Make your own rooms, characters and pets in Blender

LifeHQ loads rooms, characters and pets as **glTF binary files (`.glb`)**, the standard 3D format Blender exports. You tell LifeHQ what each piece of furniture does with a **custom property**, so no code is needed.

## The rules in one minute

- **Scale**: 1 Blender unit = 1 metre. The built-in rooms are 8 × 8 m with 3 m walls; a character is about 1.3 m tall.
- **Orientation**: the camera looks from the **+X, −Y corner** (roughly Blender's default view), so put your two visible walls along **−X** and **+Y**. The floor's centre should be at the origin.
- **Tag furniture** with a custom property named `lifehq` (see the table).
- **Export** as glTF Binary with _Custom Properties_ ticked.

## Start from the example

[`examples/blender/make_example_room.py`](https://github.com/NathanDSanta/LifeHQ/blob/develop/examples/blender/make_example_room.py) builds a small tagged room and exports it. In Blender, open the **Scripting** tab, open that file, press **Run Script**, then import `example_room.glb` in LifeHQ. Look at how its objects are tagged and change it into your own room.

## Tagging furniture

Select an object, open **Object Properties → Custom Properties**, click **New**, and set:

- **Property name**: `lifehq`
- **Type**: String
- **Value**: one of the actions below

| Value       | What happens when you use it                       |
| ----------- | -------------------------------------------------- |
| `diary`     | Diary console                                      |
| `notes`     | Notes search console                               |
| `tasks`     | Tasks console                                      |
| `music`     | Music console; the object pulses while music plays |
| `dashboard` | Opens the dashboard                                |
| `calendar`  | Opens the calendar (diary)                         |
| `settings`  | Opens settings                                     |
| `seat`      | The character sits on it and stays there           |
| `floor`     | The walkable area (use your floor object)          |
| `solid`     | Not usable, but the character walks around it      |

Optional: add a second property `lifehq_label` (String) to name it, e.g. `Captain's log`. That name shows when you hover it.

**Grouping several objects into one piece of furniture**: add an **Empty** (Add → Empty → Plain Axes), parent the parts to it (select the parts, then the Empty last, **Ctrl+P → Object**), and put the `lifehq` property on the Empty. Clicking any part then uses the whole group.

**No time for properties?** Naming an object `LHQ_music`, `LHQ_seat`, and so on works too.

## Exporting

1. **File → Export → glTF 2.0 (.glb/.gltf)**.
2. Format: **glTF Binary (.glb)**.
3. Under **Include**, tick **Custom Properties** (this is the important one). Tick **Punctual Lights** if you placed lamps.
4. Under **Transform**, keep **+Y Up** ticked.
5. Under **Mesh**, tick **Apply Modifiers**.
6. Export.

## Adding it to LifeHQ

Open **Settings → 3D hub** and click **Import room**, **Import character** or **Import pet**, then pick your `.glb`. LifeHQ copies it into your vault (`.lifehq/maps`, `.lifehq/characters` or `.lifehq/pets`) and switches to it. To update a model, export again and import it with the same file name.

## Characters and pets

- Model it facing **−Y**, which is the way it faces you in Blender's Front view (numpad 1).
- Put the feet at the origin.
- Optional animations (Action names): `Idle`, `Walk`, `Sit`, `Sleep`, `Wave`, `Dance`, `Stretch`. LifeHQ plays whichever exists for what the character is doing, and falls back to `Idle` (or `Sit` for `Sleep`). Push each action to an NLA track so the exporter includes it.
- To go back to the built-in character or pets, pick **Built-in** under Character or Pet in **Settings → 3D hub**. A Blender pet replaces your first pet.

## Tips for a good look

- Keep it low-poly with flat colours; the lighting does the rest.
- Use **Emission** on lamps, screens and LEDs; it glows in the hub.
- Lights exported from Blender are often much too bright in glTF. Lower their power, or leave them out and rely on LifeHQ's lighting.
- Test often: import, look, adjust, export again.
