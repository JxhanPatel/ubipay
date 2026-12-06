#!/usr/bin/env bash
# Rebuild the small runtime image derivatives from design-assets/originals.
# Requires ffmpeg with libwebp support.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/design-assets/originals"
OUT="$ROOT/src/assets"
mkdir -p "$OUT"

webp() {
  local input="$1" output="$2" size="$3" quality="$4"
  ffmpeg -hide_banner -loglevel error -y \
    -i "$SRC/$input" \
    -vf "scale=${size}:${size}:flags=lanczos" \
    -frames:v 1 -c:v libwebp -lossless 0 -q:v "$quality" -pix_fmt yuva420p \
    "$OUT/$output"
}

webp logo-for-qr.png logo-for-qr.webp 96 90
webp logo.png logo.webp 96 90
webp arc.png arc.webp 64 90
webp qday.png qday.webp 64 90
webp usd8.png usd8.webp 96 90

ffmpeg -hide_banner -loglevel error -y \
  -i "$SRC/logo.png" \
  -vf "scale=48:48:flags=lanczos" \
  -frames:v 1 -c:v png -pix_fmt rgba \
  "$OUT/favicon.png"

printf 'Runtime image derivatives written to %s\n' "$OUT"