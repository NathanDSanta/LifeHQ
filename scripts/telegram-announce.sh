#!/usr/bin/env bash
# Sends a release announcement to Telegram: three screenshots, the links and the PDF guide.
# Needs TOKEN (bot token), CHAT (chat id) and VERSION in the environment.
set -euo pipefail

api="https://api.telegram.org/bot${TOKEN}"
repo="https://github.com/NathanDSanta/LifeHQ"
site="https://nathandsanta.github.io/LifeHQ/"

# Telegram photos must be JPEG or PNG.
for shot in hub-shelter hub-spaceship dashboard; do
  convert "website/img/${shot}.webp" "/tmp/${shot}.jpg"
done

curl -sf "${api}/sendMediaGroup" \
  --form-string chat_id="${CHAT}" \
  -F media='[{"type":"photo","media":"attach://a"},{"type":"photo","media":"attach://b"},{"type":"photo","media":"attach://c"}]' \
  -F a=@/tmp/hub-shelter.jpg -F b=@/tmp/hub-spaceship.jpg -F c=@/tmp/dashboard.jpg > /dev/null

text="LifeHQ v${VERSION} is out!

Website: ${site}
Download: ${repo}/releases/tag/v${VERSION}
Guides: ${repo}/wiki

The 4-page guide is attached."

curl -sf "${api}/sendDocument" \
  --form-string chat_id="${CHAT}" \
  --form-string caption="${text}" \
  -F document=@website/LifeHQ-guide.pdf > /dev/null

echo "Sent to Telegram."
