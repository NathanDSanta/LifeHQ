#!/usr/bin/env bash
# Gathers the server's release files in dist-server/. Needs VERSION in the environment,
# and the static binary already built for x86_64-unknown-linux-musl.
set -euo pipefail

out=dist-server
rm -rf "$out" && mkdir -p "$out"

cp server/target/x86_64-unknown-linux-musl/release/lifehq-server "$out/lifehq-server-x86_64-linux"
cp server/.env.example "$out/lifehq-server.env.example"

# The compose file builds the image from this release's source on GitHub,
# so a server needs only these two files: no clone, no registry.
sed "s|^    build: \.\$|    build: https://github.com/NathanDSanta/LifeHQ.git#v${VERSION}:server|" \
  server/docker-compose.yml > "$out/lifehq-server-compose.yml"
grep -q "#v${VERSION}:server" "$out/lifehq-server-compose.yml" || {
  echo "Could not pin the compose file to v${VERSION}" >&2
  exit 1
}
ls -l "$out"
