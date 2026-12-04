# Troubleshooting

## The window is blank or white on Linux (Wayland, NVIDIA)

WebKitGTK sometimes fails with NVIDIA drivers on Wayland compositors such as niri. Start LifeHQ with:

```sh
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./LifeHQ_*.AppImage
```

If that fixes it, put the variable in your `.desktop` file's `Exec=` line, or in niri's `environment { }` block.

## The 3D hub is slow

LifeHQ draws the hub on your GPU with WebGL. On Linux, check that hardware acceleration works (`glxinfo -B` should not say `llvmpipe`). On laptops with two GPUs, start LifeHQ on the dedicated one (for NVIDIA: `prime-run ./LifeHQ_*.AppImage`).

## Google sign-in blocked on Linux

Google sometimes refuses sign-in from embedded browsers. LifeHQ already presents itself as a regular browser. If it still refuses:

1. Sign in to music.youtube.com once in the LifeHQ YouTube window using **"Sign in with a passkey"** or the QR code on your phone, if offered, or
2. Try again later; Google's check is not consistent.

On Windows this does not happen (it uses Microsoft Edge's engine).

## The companion has a black background

Your compositor did not give the window transparency. On niri this works out of the box; make sure the window rule from [Desktop companion](Desktop-companion) is present. On X11 you need a compositor (picom).

## Where are my settings?

- Vault location: in the app's config folder (`~/.config/io.github.nathandsanta.lifehq/settings.json` on Linux, `%APPDATA%\io.github.nathandsanta.lifehq\settings.json` on Windows).
- Everything else (theme, hub, dashboard): inside your vault, in `.lifehq/`.

## Something else

[Open an issue](https://github.com/NathanDSanta/LifeHQ/issues/new) with what you did, what you expected and what happened. Screenshots help.
