# Sync and backups

LifeHQ can keep a vault the same on all your computers, and make encrypted backups you can keep anywhere. Both are end-to-end encrypted: nothing leaves your computer readable, not even to your own server.

## Sync your devices

Sync works **peer to peer**: your computers talk to each other directly. No account and no cloud are needed.

### Pair them

1. On the first computer: **Settings → Sync → Start**. LifeHQ shows a **pairing code** (it starts with `LHQ1-`). Copy it.
2. On the next computer, open the same kind of vault (a new empty folder is fine): **Settings → Sync → Join…**, and paste the code.
3. That's it. They find each other and sync within a minute. Add more computers with the same code (**Show code** shows it again).

Treat the pairing code like a password: anyone who has it can join your group.

### How they find each other

- **Same network** (home Wi-Fi, LAN): automatically. Leave **Local network** on.
- **NetBird or another VPN**: type the other computer's address in **Addresses**, for example `100.64.0.7:47660`. LifeHQ listens on port `47660` (or the next free one; **Devices** shows which).
- **Anywhere else**: set up a [LifeHQ server](LifeHQ-server) in **Settings → Server**. Devices then find each other through it, and if they still can't connect directly (two different home networks, say), the server passes their encrypted traffic along.

**Devices** shows each computer, when it last synced, and whether that went directly or through the relay. **Sync now** syncs straight away; otherwise LifeHQ syncs every minute and a few seconds after you change something.

### What syncs

Every note, picture and file in the vault, your folder icons, and settings such as the theme or keymaps. Not synced: the trash (`.trash`), open tabs, and Git folders.

### When two computers change the same note

The newer change wins, and the other version is kept next to it as `Note (conflict laptop 2026-12-09).md`, so nothing you wrote is ever lost. Compare them, keep what you want and delete the copy.

If a note was deleted on one computer but edited on another, the edit wins and the note comes back.

A note deleted on another computer goes to this computer's `.trash` too, so you can get it back.

## Backups

A backup is a single `.lhqbackup` file holding the whole vault, compressed and encrypted. Copy it to a USB stick, a NAS or a cloud drive: without your passphrase it's unreadable.

1. **Settings → Backups → Passphrase → Set…**. Choose a passphrase you won't forget and write it down: LifeHQ can't recover it.
2. **Back up** saves one now, in `Documents/LifeHQ Backups/<vault>` (change the **Folder** if you like). **Save as…** saves one anywhere you choose.
3. Set **Automatically** to every day or every week, and how many to **Keep**.
4. With a server set up, tick **Also on the server** to upload each backup there too.

### Restore

- **Restore…** next to a backup in the list, or **Restore from a file…** for one you copied somewhere.
- Pick an **empty folder** to restore into (LifeHQ never overwrites a vault), enter the passphrase if asked, and choose **Open it**.
- **On a new computer** with a server: set up the server first, then **From another computer…** restores the newest backup of the vault you pick.

## Privacy, in short

- Sync traffic is encrypted between your devices with keys made from the pairing code; each connection gets fresh keys.
- Backups are encrypted with a key made from your passphrase (Argon2id, then XChaCha20-Poly1305), in 1 MB pieces that can't be swapped, removed or cut off without LifeHQ noticing.
- The pairing key, the server token and your backup key stay on each computer, in LifeHQ's settings folder, never in the vault.
- The server only ever sees encrypted data, random ids, sizes and times. See [what the server can and can't see](LifeHQ-server#what-the-server-can-and-cant-see).

## Danger zone

**Settings → Danger zone** has **Leave the sync group** (this computer stops syncing; the notes stay) and **Delete server backups** (every backup of this vault on the server).
