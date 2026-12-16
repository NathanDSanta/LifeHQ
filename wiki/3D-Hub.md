# The 3D hub

The hub is the same app as a little game: an isometric room where each piece of furniture opens a feature. Click **3D hub** in the top bar and the room opens **in its own window**, so you can keep it next to your notes or on another screen. In the browser preview the hub opens inside the page instead.

The buttons are icons; rest the mouse on one to see its name.

| Where       | Button                      | What it does                                                                          |
| ----------- | --------------------------- | ------------------------------------------------------------------------------------- |
| Top left    | Footprints (or a gamepad)   | **Let it roam**, or **Take control** back while it roams                              |
| Top right   | Screen                      | **Graphics** (it shows a pause sign while a game runs, and a crossed screen when off) |
| Top right   | Sofa                        | **Room and furniture**                                                                |
| Top right   | T-shirt                     | **Character and pets**                                                                |
| Top right   | Tiles, in the accent colour | **Open LifeHQ**, or **Normal mode** in the browser preview                            |
| Bottom left | **?**                       | Shows the controls; press it again to hide them                                       |

Both windows share the same vault, settings and music: what you write in the hub shows up in the app, and the speaker shows the song playing in the app.

The hub and the [desktop companion](Desktop-companion) run in a process of their own, a little below normal priority, so the app stays quick and your games come first. If that process ever stops, LifeHQ opens the hub again once and tells you in the main window; if it stops twice within a minute it stays closed until you open it.

## Graphics and games

The graphics button (the screen at the top right) names the mode and how many frames a second the hub draws when you rest the mouse on it. Click it to choose how much the hub may use your graphics card. The choice is saved **on this computer only**, since each computer has its own card. The tray menu's **Hub graphics** switches the mode too, handy just before you start a game.

| Mode              | What it does                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Full**          | The best look at 60 frames a second, on your most powerful graphics card.                                                                         |
| **Eco** (default) | Almost as good at 30 frames a second, on the power-saving card. In the background it draws 15 frames a second, and only when something moves.     |
| **Processor**     | Draws on the processor (the software renderer) at 20 frames a second and leaves the graphics card alone. Switching to or from it reopens the hub. |
| **Off**           | Draws nothing: the room stays as a still picture and the companion closes. **Turn on (Eco)** brings it back.                                      |

**Quality** sets how pretty each frame is: **Light** (fewer pixels, soft shadows under feet), **Balanced** and **High** (sharper edges, live shadows). **Auto** picks High on Full and Balanced on Eco; Processor always uses Light. Whatever the mode, the hub draws nothing while its window is minimized or hidden.

**While a game runs** decides what the hub and the companion do when you play:

- **Pause** (default): they stop drawing, and carry on 5 seconds after the game closes.
- **Draw lightly**: they keep going at 20 frames a second on Light.
- **Keep going**: nothing changes.

LifeHQ spots games through [GameMode](https://github.com/FeralInteractive/gamemode) and Steam on Linux (any game Steam starts, and any game started with `gamemoderun`), and through full-screen apps on Windows.

## Controls

|                            | Keyboard and mouse                                         | Controller |
| -------------------------- | ---------------------------------------------------------- | ---------- |
| Walk                       | Click the floor, or WASD / arrow keys                      | Left stick |
| Use furniture              | Click it, or stand next to it and press **E** or **Enter** | **A**      |
| Leave a console / stand up | **Esc**                                                    | **B**      |
| Wave hello                 | Click your character                                       |            |
| Zoom                       | Mouse wheel                                                |            |

## Who is in control

The pill at the top left shows the mode:

- **You're in control**: your keyboard, mouse or controller moves the character.
- **Roaming on its own**: the character wanders and visits furniture by itself. Click the footprints button (**Let it roam**) to start it, or just press a key or click to take control back.
- **Sitting**: the character sits on a seat and stays there.

When the LifeHQ window loses focus, the character starts roaming **unless it is sitting**, so you can leave it on the sofa while you work.

## Furniture

Click a piece of furniture and your character walks over and opens a pop-up. Furniture with more than one panel shows them as tabs. Click the sliders icon in the pop-up to **choose what it shows**; your choice is saved for that piece of furniture.

| Furniture           | Shows by default                                                             |
| ------------------- | ---------------------------------------------------------------------------- |
| Speaker             | **Now playing**: the song, artist, play/pause, next, previous, YouTube Music |
| Desk                | **Computer** (diary, tasks, notes and music consoles) and **Papers**         |
| Picture board       | **Pictures** from your gallery                                               |
| Notes, Tasks        | A console for that feature                                                   |
| Calendar            | **Clock & weather**, and a link to the diary                                 |
| Dashboard, Settings | A link to that page in LifeHQ                                                |
| Sofa                | Your character sits down                                                     |
| Bed                 | Your character lies down and sleeps                                          |

Panels you can pick: Now playing, Computer, Papers, Pictures, Tasks, Diary, Notes, Clock & weather and Open in LifeHQ.

- **Papers** is a notepad saved to `Hub/Desk papers.md` in your vault.
- **Consoles** know `help`, `clear` and `exit`. Diary: type anything to add a time-stamped entry. Tasks: `add <text>`, or a task's number to complete it. Notes: type words to search, `open <n>` to open a result. Music: `play`, `pause`, `next`, `prev`, `youtube`.

Music furniture (speakers, jukebox, RGB tower) pulses while music plays.

## Gallery and the picture board

Open the **Picture board** and click **Import pictures** to add images (PNG, JPEG, GIF, WebP). They are copied to the `Gallery` folder in your vault, so they travel with your notes. In the **Gallery** tab, click a picture to pin it to the board or take it down; up to six fit. Pinned pictures hang on the cork board in the room as little framed photos.

## The sofa

Sitting on a seat shows a bar of pose buttons at the bottom:

- **Sit** (armchair)
- **Lie down** (bed; on seats long enough, like the sofa)
- **Read a book** (book): your character opens a book on their lap
- **Play with your pet** (paw): your pets come over and play in front of you
- **Stand up** (standing figure)

## The window, time of day and weather

Every room has a window. The sky outside and the light in the room follow the time of day: sunrise, golden hour, dusk and a starry night with the moon.

To follow your real weather too, open the **Calendar** and in **Clock & weather** search for your city or press **Use my location** (LifeHQ asks before sharing it, and only keeps a rounded position). Clouds, fog, rain, snow and storms then show in the window, and grey weather dims the room. Weather comes from [Open-Meteo](https://open-meteo.com) (no account needed) and refreshes every 15 minutes. **Forget** removes the place. Without a place, the hub guesses the daylight from your clock and time zone.

## Rooms and furniture

Click the sofa button (**Room and furniture**, top right) to decorate.

- **Rooms**: Bedroom (in a garden), Cabin (in a snowy forest), Witch tower (the round top of a tower, above the clouds) and Space pod (drifting past a ringed planet). Each one is small and cozy, with a bit of the outside around it.
- **Places**: every room keeps a place for a bed, sofa, desk, window, board, shelf, music, lamp, side table, plant and rug. Under each place, pick one of 4 to 7 pieces. Your picks are saved per room.

What a piece does depends on its place: the desk opens the computer, the shelf your notes, the board your pictures, and so on, whichever piece stands there.

## Your character and pets

Click the T-shirt button (**Character and pets**, top right) to open the character creator. Your character stands on a podium in the middle: drag to turn around it, scroll to zoom, and try the **Idle**, **Walk**, **Wave**, **Dance** and **Stretch** poses. The camera moves to whatever you are editing, and every option is shown as a little picture of your character wearing it. Nothing is saved until you press **Done**; **Cancel** throws the changes away, and **Undo** steps back.

- **Presets**: eight ready-made looks to start from.
- **Body**: female or male, sliders for height, build and head size, proportion sliders for legs, arms, shoulders, waist, hips and neck, a bust slider on the female body, and skin tone (plus a few fantasy tones).
- **Face**: 35 eye styles and eye colour, 26 eyebrows, 20 mouths and lip colour. Try the nine expressions (happy, laugh, surprised, sad, angry, sleepy, wink, playful) with the buttons on the left of the preview.
- **Hair**: 34 hairstyles and 13 beards, in any colour.
- **Outfit**: 50 tops, 33 bottoms and 27 pairs of shoes, many in several colours. The **Spring**, **Summer**, **Autumn** and **Winter** buttons show only the clothes for that season.
- **Extras**: glasses, headwear (including winter hats, a snowman head and pumpkin heads) and earrings.
- **Pets**: up to four, from fifteen animals: a kitten, a fox and an owl, each in several coats, and a dog, bunny, panda, penguin, pig, chick, koala, parrot, tiger, cow, polar bear and monkey. Each has a size slider. The preview shows the selected pet.
- **Random** makes a surprise look.

Your character breathes, blinks, looks around and sometimes folds its arms or cheers while standing. Its face follows what it does: happy when it waves, laughing when it dances, sleepy in bed. It sits on sofas with its back to the backrest, sleeps on beds, and dances when music plays. Pets follow you (and run to catch up), sit down when you stop, play when you dance, and curl up to nap when you sleep.

### Where it all comes from

- The character, clothes, hair and face pictures are the [Decentraland avatar assets](https://github.com/decentraland/avatar-assets) (Apache-2.0). The animations are from the [Quaternius Universal Animation Library](https://quaternius.com) (CC0). `tools/character/build.mjs` turns them into the small kit in `public/character`.
- The furniture and scenery are from [KayKit Furniture Bits](https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0) by Kay Lousberg and several [Kenney](https://kenney.nl/assets) kits (all CC0).
- The kitten, fox and owl are [Vuena's free low-poly animals](https://github.com/Vuena/free-low-poly-animals-cc0); the cube animals are [Kenney's Cube Pets](https://kenney.nl/assets/cube-pets) (all CC0).

The full list is in the README's Credits section; `tools/rooms/README.md` and `tools/character/README.md` explain how the files are built.
