# The 3D hub

The hub is the same app as a little game: an isometric room where each piece of furniture opens a feature. Click **3D hub** in the top bar and the room opens **in its own window**, so you can keep it next to your notes or on another screen. **Open LifeHQ** (top right) brings the main window forward. In the browser preview the hub opens inside the page instead, with **Normal mode** to go back.

Both windows share the same vault, settings and music: what you write in the hub shows up in the app, and the speaker shows the song playing in the app.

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
- **Roaming on its own**: the character wanders and visits furniture by itself. Click **Let it roam** to start it, or just press a key or click to take control back.
- **Sitting**: the character sits on a seat and stays there.

When the LifeHQ window loses focus, the character starts roaming **unless it is sitting**, so you can leave it on the sofa while you work.

## Furniture

Click a piece of furniture and your character walks over and opens a pop-up. Furniture with more than one panel shows them as tabs. Click the sliders icon in the pop-up to **choose what it shows**; your choice is saved for that piece of furniture.

| Furniture                 | Shows by default                                                             |
| ------------------------- | ---------------------------------------------------------------------------- |
| Speaker                   | **Now playing**: the song, artist, play/pause, next, previous, YouTube Music |
| Desk                      | **Computer** (diary, tasks, notes and music consoles) and **Papers**         |
| Picture board             | **Pictures** from your gallery                                               |
| Notes, Tasks              | A console for that feature                                                   |
| Calendar                  | **Clock & weather**, and a link to the diary                                 |
| Dashboard, Settings       | A link to that page in LifeHQ                                                |
| Seat (sofa, bench, chair) | Your character sits down                                                     |
| Bed (a seat named "Bed")  | Your character lies down and sleeps                                          |

Panels you can pick: Now playing, Computer, Papers, Pictures, Tasks, Diary, Notes, Clock & weather and Open in LifeHQ.

- **Papers** is a notepad saved to `Hub/Desk papers.md` in your vault.
- **Consoles** know `help`, `clear` and `exit`. Diary: type anything to add a time-stamped entry. Tasks: `add <text>`, or a task's number to complete it. Notes: type words to search, `open <n>` to open a result. Music: `play`, `pause`, `next`, `prev`, `youtube`.

Music furniture (speakers, jukebox, RGB tower) pulses while music plays.

## Gallery and the picture board

Open the **Picture board** and click **Import pictures** to add images (PNG, JPEG, GIF, WebP). They are copied to the `Gallery` folder in your vault, so they travel with your notes. In the **Gallery** tab, click a picture to pin it to the board or take it down; up to six fit. Pinned pictures hang on the cork board in the room as little framed photos.

## The sofa

Sitting on a seat shows a bar at the bottom with poses:

- **Sit**
- **Lie down** (on seats long enough, like the sofa)
- **Read a book**: your character opens a book on their lap
- **Play with your pet**: your pets come over and play in front of you
- **Stand up**

## The window, time of day and weather

The Starter room and the Gamer bedroom have a window. The sky outside and the light in the room follow the time of day: sunrise, golden hour, dusk and a starry night with the moon.

To follow your real weather too, open the **Calendar** and in **Clock & weather** search for your city or press **Use my location** (LifeHQ asks before sharing it, and only keeps a rounded position). Clouds, fog, rain, snow and storms then show in the window, and grey weather dims the room. Weather comes from [Open-Meteo](https://open-meteo.com) (no account needed) and refreshes every 15 minutes. **Forget** removes the place. Without a place, the hub guesses the daylight from your clock and time zone.

## Rooms and skins

Pick a room and a skin from the menus at the top right, or in **Settings → 3D hub**.

- **Rooms**: Starter room, Spaceship bridge, Mountain shelter (with a campfire), Gamer bedroom, plus any you [make in Blender](Blender).
- **Skins** change the console colours and the light: Neon, Cozy, Retro terminal, Sakura.

## Your character and pets

Click **Character** (top right) to open the character creator. Your character stands on a podium in the middle: drag to turn around it, scroll to zoom, and try the **Idle**, **Walk**, **Wave**, **Dance** and **Stretch** poses. The camera moves to whatever you are editing, and every option is shown as a little picture of your character wearing it. Nothing is saved until you press **Done**; **Cancel** throws the changes away, and **Undo** steps back.

- **Presets**: eight ready-made looks to start from.
- **Body**: female or male, sliders for height, build and head size, and skin tone (plus a few fantasy tones).
- **Face**: face shape (oval, round, square, heart, long), jaw and cheek sliders, nose shape and size, mouth shape, width, fullness and lip colour.
- **Eyes**: shape (round, almond, hooded, upturned, downturned, monolid), colour, size and spacing, eyebrows, and make-up (eyeliner, eyeshadow) in any colour.
- **Hair**: 17 styles, from buzz and undercut to long, wavy, braid and afro, in any colour, plus facial hair (stubble, mustache, goatee, beard).
- **Outfit**: tops (T-shirt, tank, crop, long sleeve, sweater, hoodie, jacket, blazer, techwear, dress), bottoms (pants, jeans, cargo, joggers, shorts, skirt) and shoes, each in any colour.
- **Extras**: glasses (round, square, sunglasses, visor), headwear, earrings, and marks (freckles, blush, mole, scar, cyber lines).
- **Pets**: up to four, each a cat, dog, snake, hamster, bunny, bird or turtle, with several coats or breeds, a size slider and a collar colour. The preview shows the selected pet.
- **Random** makes a surprise look.

Your character breathes, blinks, looks around and sometimes stretches or waves while standing. It sits on chairs with its back to the backrest, sleeps on beds, and dances when music plays. Pets follow you, sit down when you stop, play when you dance, and curl up to nap when you sleep.
