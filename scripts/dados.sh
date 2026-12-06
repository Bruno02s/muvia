#!/usr/bin/env bash
# Baixa o GTFS oficial da ETUFOR (Fortaleza) e monta a base do Muvia no PostgreSQL.
# Pode rodar de novo: recria as tabelas do zero.
# Uso: scripts/dados.sh [--baixar]   (--baixar força um novo download)
set -euo pipefail
cd "$(dirname "$0")/.."

# Portal de Dados Abertos de Fortaleza, feed "GTFS 03/2026".
URL="https://dados.fortaleza.ce.gov.br/dataset/d6f1e64c-aca3-4867-8f39-53b7c9c2d211/resource/7058bfbe-5ba2-45f4-9a91-af1508a7c05b/download/arquivo_google.zip"
ZIP=dados/etufor_gtfs.zip

if [ "${1:-}" = "--baixar" ] || [ ! -f "$ZIP" ]; then
  curl -fSL -o "$ZIP.tmp" "$URL" && mv "$ZIP.tmp" "$ZIP"
fi
mkdir -p dados/gtfs
unzip -q -o -j "$ZIP" '*.txt' -d dados/gtfs

touch .env
for chave in MUVIA_DB_SENHA MUVIA_API_TOKEN; do
  grep -q "^$chave=" .env || printf '%s=%s\n' "$chave" "$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')" >> .env
done

docker compose up -d --wait db
docker compose exec -T db psql -q -v ON_ERROR_STOP=1 -U muvia -d muvia -f /sql/importar.sql
docker compose exec -T db psql -q -v ON_ERROR_STOP=1 -U muvia -d muvia -f /sql/muvia.sql
