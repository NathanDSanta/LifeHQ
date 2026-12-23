# Install LifeHQ

Download LifeHQ from the [Releases page](https://github.com/NathanDSanta/LifeHQ/releases/latest). Pick the file for your system from the **Assets** list.

## Windows 10 and 11

1. Download `LifeHQ_x.y.z_x64-setup.exe`.
2. Double-click it. If Windows SmartScreen says "Windows protected your PC", click **More info**, then **Run anyway** (the app is not code-signed yet).
3. Click through the installer. LifeHQ appears in the Start menu.

Prefer an MSI for managed installs? Use `LifeHQ_x.y.z_x64_en-US.msi` instead.

## CachyOS, Manjaro and other Arch-based systems

The AppImage works on any Arch-based system.

1. Download `LifeHQ_x.y.z_amd64.AppImage`.
2. Make sure FUSE 2 is installed (AppImages need it):
   ```sh
   sudo pacman -S --needed fuse2 webkit2gtk-4.1
   ```
3. Make it runnable and start it:
   ```sh
   chmod +x LifeHQ_*.AppImage
   ./LifeHQ_*.AppImage
   ```

To get a menu entry, move the AppImage to `~/Applications` and use a tool such as _Gear Lever_ or _AppImageLauncher_, or add a file `~/.local/share/applications/lifehq.desktop` yourself:

```ini
[Desktop Entry]
Type=Application
Name=LifeHQ
Comment=Your life's headquarters
Exec=/home/YOU/Applications/LifeHQ_amd64.AppImage
Categories=Office;Utility;
```

Change `Exec=` to where your AppImage is. On Wayland with an NVIDIA card, see [Troubleshooting](Troubleshooting#the-window-is-blank-or-white-on-linux-wayland-nvidia) for a variable you may need there.

## Debian, Ubuntu, Fedora

Use `LifeHQ_x.y.z_amd64.deb` (Debian/Ubuntu: `sudo apt install ./LifeHQ_*.deb`) or `LifeHQ-x.y.z-1.x86_64.rpm` (Fedora: `sudo dnf install ./LifeHQ-*.rpm`).

## First launch

LifeHQ makes an empty folder at `Documents/LifeHQ` and opens on today's page. To use a folder you already have (an Obsidian vault, for example), choose it in **Settings → General → Folder**. LifeHQ doesn't add any example notes. Continue with [First steps](First-steps).

## Updating

Download the new version and install it over the old one. Your notes live in your vault folder, so they are never touched by an update.
