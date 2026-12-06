#!/usr/bin/env bash
# App simulado: posição -> paradas próximas -> ônibus -> pedido -> status.
# Uso: scripts/app.sh [latitude longitude]
set -euo pipefail
cd "$(dirname "$0")/.."

# Passado pelo ambiente, para o token não aparecer na lista de processos.
export MUVIA_API_TOKEN="$(sed -n 's/^MUVIA_API_TOKEN=//p' .env)"
TTY=(); [ -t 0 ] && TTY=(-t)
exec docker run --rm -i "${TTY[@]}" --network host -e MUVIA_API_TOKEN -e PYTHONDONTWRITEBYTECODE=1 \
  -v "$PWD/scripts/app.py:/app.py:ro" -v "$PWD/certs/ca.crt:/ca.crt:ro" python:3-alpine python -u /app.py "$@"
