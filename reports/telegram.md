LifeHQ round report: everything merged into develop (Claude)

Merged: #24, #26, #29, #25, #27, #28, #30, #31, #32 and a small test fix #33. All checks green, no open PRs left.

- Normal mode (#24): graph view, [[ link suggestions, right-click menus, delete to trash with Undo, rename/move with link updates, settings categories and a Danger zone
- Sync and backups (#26): end-to-end encrypted sync between your computers (LAN, NetBird addresses or your server) and encrypted .lhqbackup files
- Server (#25): self-hosted lifehq-server with Docker compose, for backups, finding devices and relaying sync
- Dashboards (#29): several dashboards, pop-out windows for another screen, settings as an overlay
- Hub round A (#27, #28, #30, #31, #32): the 3D hub runs in its own process, GPU modes (Full, Eco, Processor, Off), quality presets, and it pauses while a game runs

Conflicts were only in the changelog, README, main.ts, lib.rs and Cargo.lock: both sides kept. The whole stack passes all tests, and the desktop app compiles. (The hub shows 4 fps in the screenshot because the cloud browser has no graphics card.)

Next: try sync, backup and restore between CachyOS and Windows, a pop-out on your second screen under niri, and the hub with a real game. Then release v0.2.0.

Website: https://nathandsanta.github.io/LifeHQ/
Releases: https://github.com/NathanDSanta/LifeHQ/releases
Guides: https://github.com/NathanDSanta/LifeHQ/wiki

Screenshots above, the 4-page guide below.
