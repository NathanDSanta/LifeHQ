# LifeHQ server

The LifeHQ server is an optional helper you run on your own machine (a home server, a NAS, a Raspberry Pi, a cheap VPS). It:

- keeps your **backups**, encrypted, so they're safe off your computer;
- helps your devices **find each other** for sync;
- **relays** sync between two devices that can't connect directly (for example, a laptop on café Wi-Fi and a desktop at home).

It can't read your notes: everything is encrypted on your devices before it is sent.

You don't need it. Without it, sync works between devices on the same network or over NetBird, and backups can be saved to any folder or USB stick.

## Set it up with Docker

You need [Docker](https://docs.docker.com/engine/install/) with the compose plugin.

1. Make a folder, for example `~/lifehq-server`.
2. From the [latest release](https://github.com/NathanDSanta/LifeHQ/releases/latest), download **lifehq-server-compose.yml** and **lifehq-server.env.example** into it. Rename them to `docker-compose.yml` and `.env`.
3. Make a token, a long password your devices will use:

   ```sh
   openssl rand -hex 32
   ```

   Open `.env` and paste it after `LIFEHQ_TOKEN=`.

4. Start it:

   ```sh
   cd ~/lifehq-server
   docker compose up -d
   ```

   `docker compose logs` should end with `lifehq-server … ready`.

5. In LifeHQ, open **Settings → Sync** or **Settings → Backups**, enter the server address (for example `http://192.168.1.20:8787`, or the machine's NetBird address) and the token, and press **Test**.

To update, download the new release's compose file and run `docker compose up -d --build`.

## Reaching it from outside home

The easiest way is NetBird: use the server machine's NetBird address. If you'd rather expose it on the internet, put it behind a reverse proxy with HTTPS (Caddy does this in two lines, see the [server README](https://github.com/NathanDSanta/LifeHQ/blob/develop/server/README.md#reaching-it)).

## Without Docker

Each release also has a single Linux program, **lifehq-server-x86_64-linux**. Set `LIFEHQ_TOKEN` and run it; the [server README](https://github.com/NathanDSanta/LifeHQ/blob/develop/server/README.md#without-docker) has a ready systemd user service.

## Settings

| In `.env`              | Default    | What it does                                       |
| ---------------------- | ---------- | -------------------------------------------------- |
| `LIFEHQ_TOKEN`         | (required) | The password your devices use.                     |
| `LIFEHQ_MAX_BACKUP_MB` | 2048       | The biggest backup accepted.                       |
| `LIFEHQ_KEEP_BACKUPS`  | 0          | Keep only the newest N backups per vault (0: all). |
| `LIFEHQ_LOG`           | info       | How much it logs.                                  |

## What the server can and can't see

It **can't** see your notes, file names, pictures or settings: backups and sync traffic are encrypted on your devices with keys it never gets.

It **can** see that your devices exist and when they connect, their IP addresses, the size and time of each backup, and how much sync traffic passes through it.
