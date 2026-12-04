# Desktop companion

Your character and pet can live on your desktop in a small transparent window that stays above other windows, like a desktop pet.

- Turn it on in **Settings → Desktop companion → Show companion**, or from the tray menu (**Desktop companion**).
- Drag it anywhere with the mouse.
- Hover it to see its buttons: ♫ opens YouTube Music, × hides it.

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
