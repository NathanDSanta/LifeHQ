# Troubleshooting

## The window is blank or white on Linux (Wayland, NVIDIA)

WebKitGTK sometimes fails with NVIDIA drivers on Wayland compositors such as niri. Start LifeHQ with:

```sh
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./LifeHQ_*.AppImage
```

If that fixes it, put the variable in your `.desktop` file's `Exec=` line, or in niri's `environment { }` block.

## The 3D hub is slow

LifeHQ draws the hub on your GPU with WebGL. First check the hub's graphics button: **Processor** draws on the processor on purpose, so it is slower; pick **Eco** or **Full** (see [Graphics and games](3D-Hub#graphics-and-games)). On Linux, check that hardware acceleration works (`glxinfo -B` should not say `llvmpipe`). On laptops with two GPUs, **Full** asks for the dedicated card; if it still uses the other one, start LifeHQ on it (for NVIDIA: `prime-run ./LifeHQ_*.AppImage`).

## "The 3D hub stopped"

The hub runs in its own process. If that process crashes, LifeHQ opens the hub again and shows **The 3D hub stopped and was opened again.** If it crashes twice within a minute you see **The 3D hub stopped twice in a minute, so it stays closed.** Open it again when you like. If it keeps happening, try **Processor** mode (it avoids the graphics driver) and [open an issue](https://github.com/NathanDSanta/LifeHQ/issues/new). Start LifeHQ from a terminal first: the hub's messages show there, starting with `[hub]`.

## The hub keeps pausing (or doesn't pause) during games

The hub pauses while GameMode or Steam runs a game on Linux, or while a full-screen app has the screen on Windows (a full-screen video counts too). To change that, open the hub's graphics button and pick **Draw lightly** or **Keep going** under **While a game runs**. Games outside Steam pause the hub on Linux only when started with `gamemoderun`.

## Google sign-in blocked on Linux

Google sometimes refuses sign-in from embedded browsers. LifeHQ already presents itself as a regular browser. If it still refuses:

1. Sign in to music.youtube.com once in the LifeHQ YouTube window using **"Sign in with a passkey"** or the QR code on your phone, if offered, or
2. Try again later; Google's check is not consistent.

On Windows this does not happen (it uses Microsoft Edge's engine).

## The companion has a black background

Your compositor did not give the window transparency. On niri this works out of the box; make sure the window rule from [Desktop companion](Desktop-companion) is present. On X11 you need a compositor (picom).

## Where are my settings?

- Vault location: in the app's config folder (`~/.config/io.github.nathandsanta.lifehq/settings.json` on Linux, `%APPDATA%\io.github.nathandsanta.lifehq\settings.json` on Windows).
- Hub graphics: `hub-graphics.json` in the same folder, because each computer has its own graphics card.
- Everything else (theme, hub, dashboard): inside your vault, in `.lifehq/`.

## Something else

[Open an issue](https://github.com/NathanDSanta/LifeHQ/issues/new) with what you did, what you expected and what happened. Screenshots help.
