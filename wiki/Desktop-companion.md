# Desktop companion

Your whole room can float on your desktop as a little diorama: the room you chose in the hub, with your character and pets living in it, on a transparent window (no background) that stays above other windows.

- The character wanders around the room and visits furniture on its own; pets follow it.
- Changes you make in the hub (room, furniture, outfit, pets) show up in the companion straight away.
- It follows the hub's [graphics settings](3D-Hub#graphics-and-games): it closes when hub graphics are **Off**, and pauses while you play a game unless you chose otherwise.

- Turn it on in **Settings → Desktop → Show**, or from the tray menu (**Desktop companion**).
- Drag it anywhere with the mouse.
- Hover it to see its buttons: the music note opens YouTube Music, the cross hides it.

## niri (and noctalia)

niri tiles windows, so add a window rule that makes the companion float, without borders or shadow. Add this to `~/.config/niri/config.kdl`:

```kdl
window-rule {
    match title="^LifeHQ companion$"
    open-floating true
    open-focused false
    draw-border-with-background false
    focus-ring { off; }
    border { off; }
    shadow { off; }
    default-floating-position x=32 y=32 relative-to="bottom-right"
}
```

Floating windows in niri are drawn above tiled windows, so the companion stays visible while you work. Reload with `niri msg action load-config-file` (or restart niri).

If the companion shows a black box instead of a transparent background, your compositor is not giving the window an alpha channel; see [Troubleshooting](Troubleshooting).

## Windows

The companion is a normal always-on-top window. It does not show in the taskbar.
