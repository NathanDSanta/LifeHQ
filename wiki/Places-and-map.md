# Places and the map

Places are notes too. Home, uni, church, the restaurant you like: each one is a note in `Places/`, with its address, location and pictures. The **Map** page pins them all.

## Make a place

- On the map, right-click a spot → **New place here…**.
- Or search an address there, press **Enter**, pick a result and **Add as a place**.
- Or **Ctrl+K → New place**, and fill in where it is later.

Click the grey line under the place's name to change:

- **Kind**: home, uni, work, church, restaurant, café, shop, sport, outdoors, friends and family, health or other. It sets the pin's icon.
- **Address**: write it, then the search button next to it finds it on the map.
- **Location**: coordinates, or paste a **Google Maps** or **OpenStreetMap** link: LifeHQ keeps the coordinates.
- **Trip**: how you usually get there from home, like `bus 45m` or `car 15m`. The planner uses it for trips.

Drop or paste (Ctrl+V) a picture on the note, or right-click its title → **Add pictures**. Every picture you add stays in the gallery under the note (`Attachments/Places/<place>/`); any of them can become the picture.

What you write in the note shows in the map's preview.

In the file it looks like this:

```markdown
---
type: place
category: uni
address: Plaça de Sant Domènec 3, Girona
location: 41.98667, 2.82596
picture: Attachments/Places/Uni/2026-12-16 101500.jpg
trip: bus 45m
---

Lectures are on the second floor; the library stays open until 21:00.
```

## Spots inside any note

Any note can also have a `location:`, and a link like `[Café Le Bistrot](geo:41.98606,2.82491)` anywhere in a note puts a small pin on the map. **Open note** goes to that line.

## The map

- Click a pin for a preview like Google Maps': picture, kind, distance from home, address, the first lines of the note and what's **nearby**. **Open note** opens the full note; **Directions** opens Google Maps directions in your browser.
- Typing in the search box filters your own places at once. **Enter** searches addresses.
- The crosshair button shows all your places. Right-click a pin for the same actions and to copy its coordinates.

## Where the map comes from

- The map is **OpenFreeMap** (free, no account or key), made from **OpenStreetMap** data.
- Address search is OpenStreetMap's **Nominatim**. Its [usage policy](https://operations.osmfoundation.org/policies/nominatim/) asks apps to send at most one search a second, name themselves, remember answers and not search while you type. LifeHQ does all that, which is why addresses are searched only when you press Enter.
- The map needs the internet. Your places stay in your notes, on your computer.
