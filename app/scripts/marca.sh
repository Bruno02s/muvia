#!/bin/sh
# Gera as imagens do app a partir dos desenhos em docs/marca/.
set -eu
cd "$(dirname "$0")/.."
docker run --rm -v "$PWD":/app -w /app -e DONO="$(id -u):$(id -g)" alpine:3 sh -c '
  set -e
  apk add --no-cache -q rsvg-convert imagemagick
  rsvg-convert docs/marca/logo.svg -o assets/logo.png
  # Abertura do app: o logo inteiro num quadrado transparente (o fundo amarelo vem do app.json).
  # 600 de 1024 de largura cabe no círculo que o Android 12+ recorta no meio da tela.
  rsvg-convert docs/marca/logo.svg -w 600 -o /tmp/logo-600.png
  magick /tmp/logo-600.png -background none -gravity center -extent 1024x1024 assets/splash-icon.png
  rsvg-convert docs/marca/icone.svg -o assets/android-icon-foreground.png
  rsvg-convert docs/marca/icone.svg -o assets/android-icon-monochrome.png
  rsvg-convert -b "#ffd60a" docs/marca/icone.svg -o assets/icon.png
  rsvg-convert -b "#ffd60a" -w 48 -h 48 docs/marca/icone.svg -o assets/favicon.png
  rsvg-convert -b "#ffd60a" docs/marca/logo.svg -w 992 -o docs/marca/previa-logo.png
  chown "$DONO" assets/*.png docs/marca/previa-logo.png
'
