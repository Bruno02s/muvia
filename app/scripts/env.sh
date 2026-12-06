#!/usr/bin/env bash
# Cria o .env do app com o token da API, copiado do projeto muvia (sem mostrá-lo na tela).
set -euo pipefail
cd "$(dirname "$0")/.."
origem="${MUVIA_DIR:-../../Arduino/muvia}/.env"
token="$(sed -n 's/^MUVIA_API_TOKEN=//p' "$origem")"
[ -n "$token" ] || { echo "MUVIA_API_TOKEN não encontrado em $origem (rode scripts/dados.sh no muvia)" >&2; exit 1; }
(umask 077; printf 'EXPO_PUBLIC_API_TOKEN=%s\n' "$token" > .env)
echo ".env criado. Reinicie o Expo: docker compose up -d --force-recreate app"
