# LifeHQ server

A small self-hosted helper for LifeHQ's sync and backups. It:

- **keeps your backups**: the app uploads encrypted `.lhqbackup` files and can download them again;
- **helps devices find each other**: each device leaves a short encrypted note saying how to reach it;
- **relays sync traffic** between two devices that can't connect directly.

It **cannot read your notes**. Everything is encrypted on your devices before it is sent, with keys the server never gets (see [How it stays private](#how-it-stays-private)).

You don't need it: sync also works between devices on the same network, or over NetBird, without any server, and backups can go to any folder. It helps when your devices are on different networks, or when you want backups off your computer.

## Run it with Docker (recommended)

You need Docker with the compose plugin.

1. Get the two files: from the [latest release](https://github.com/NathanDSanta/LifeHQ/releases/latest) download `lifehq-server-compose.yml` and `lifehq-server.env.example` into a new folder, then rename them to `docker-compose.yml` and `.env`. (Or use this `server/` folder from the repository: copy `.env.example` to `.env`.)
2. Make a token (the password your devices will use) and put it in `.env`:

   ```sh
   openssl rand -hex 32
   ```

   ```ini
   LIFEHQ_TOKEN=paste-it-here
   ```

3. Start it:

   ```sh
   docker compose up -d
   docker compose logs -f   # "lifehq-server 0.1.0 ready"
   ```

4. In LifeHQ, open **Settings → Sync** (or **Backups**), set the server to `http://<this-machine>:8787` and paste the token. **Test** should say it's connected.

Update later with `docker compose build --pull && docker compose up -d` (or, with a new release's compose file, `docker compose up -d --build`).

### Reaching it

- **On your home network or NetBird**: use the machine's address, e.g. `http://192.168.1.20:8787` or its NetBird IP `http://100.x.y.z:8787`. Your notes are encrypted anyway, so plain HTTP is fine for privacy; the token is sent in clear on that network, though, so prefer NetBird or a reverse proxy across the internet.
- **Over the internet**: put it behind a reverse proxy with HTTPS. It must pass WebSockets on (`/v1/groups/*/relay/*`). With Caddy:

  ```caddyfile
  lifehq.example.com {
      reverse_proxy lifehq-server:8787
  }
  ```

  Caddy passes WebSockets on by itself. With Nginx, add the usual `Upgrade` and `Connection` headers.

## Settings

All through environment variables (in `.env`):

| Variable               | Default        | What it does                                                 |
| ---------------------- | -------------- | ------------------------------------------------------------ |
| `LIFEHQ_TOKEN`         | (required)     | Password every device sends. At least 16 characters.         |
| `LIFEHQ_ADDR`          | `0.0.0.0:8787` | Where to listen.                                             |
| `LIFEHQ_DATA`          | `/data`        | Where backups are kept (a Docker volume by default).         |
| `LIFEHQ_MAX_BACKUP_MB` | `2048`         | Biggest backup accepted.                                     |
| `LIFEHQ_KEEP_BACKUPS`  | `0`            | Keep only the newest N backups per vault (0 keeps them all). |
| `LIFEHQ_LOG`           | `info`         | Log detail: `error`, `warn`, `info` or `debug`.              |

## Without Docker

Each release has a static Linux binary, `lifehq-server-x86_64-linux`. For example as a systemd user service:

```ini
# ~/.config/systemd/user/lifehq-server.service
[Unit]
Description=LifeHQ server

[Service]
Environment=LIFEHQ_DATA=%h/.local/share/lifehq-server
EnvironmentFile=%h/.config/lifehq-server.env
ExecStart=%h/.local/bin/lifehq-server
Restart=on-failure

[Install]
WantedBy=default.target
```

Then `systemctl --user enable --now lifehq-server`. To build it yourself: `cargo build --release` in this folder.

## How it stays private

- **Notes and files** never reach the server in readable form. Backups are encrypted on your device (XChaCha20-Poly1305) with a key made from your backup passphrase (Argon2id). Sync traffic is encrypted between your devices with keys made from your pairing code.
- **Ids are meaningless**: a vault id is random, and a sync group id is a one-way hash of the pairing code's key, so the server can't link them to you or work back to the key.
- **What it does see**: that devices exist and when they connect, their IP addresses, the size and time of each backup, and how much sync traffic passes. Notes on the peer board fade after 10 minutes and are kept in memory only.
- **The token** only decides who may use the server. Even with it, nobody can read your backups without your passphrase.

## API

All `/v1` routes need `Authorization: Bearer <LIFEHQ_TOKEN>`. Ids are 1–64 letters, digits, `-` or `_`.

| Route                                         | Does                                                                                                  |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `GET /health`                                 | `{"ok":true,"version":…}`, no token needed                                                            |
| `GET /v1/ping`                                | Checks the token                                                                                      |
| `GET /v1/backups`                             | Vaults with backups: `[{vault, count, latest, bytes}]`, newest first                                  |
| `GET /v1/backups/{vault}`                     | List: `[{name, size, created}]`, newest first                                                         |
| `PUT /v1/backups/{vault}/{name}.lhqbackup`    | Upload (raw bytes in the body)                                                                        |
| `GET /v1/backups/{vault}/{name}.lhqbackup`    | Download                                                                                              |
| `DELETE /v1/backups/{vault}/{name}.lhqbackup` | Delete                                                                                                |
| `PUT /v1/groups/{group}/peers/{device}`       | Pin a note (≤ 4 KB, opaque bytes) for 10 minutes                                                      |
| `GET /v1/groups/{group}/peers`                | `[{device, blob (base64), age}]`                                                                      |
| `GET /v1/groups/{group}/relay/{pair}`         | WebSocket. The first two to arrive are joined for 90 seconds of waiting; then messages pass both ways |
