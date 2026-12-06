#!/usr/bin/env bash
# Faz o papel do app: cria e consulta pedidos na API do Node-RED, com o token do .env.
# Uso: scripts/pedido.sh criar [id_parada] [id_onibus]   (padrão: parada 3331, BUS-023)
#      scripts/pedido.sh status <numero>
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="https://localhost:1880"

# O token vai por stdin (-K -) para não aparecer na lista de processos.
api() { sed -n 's/^MUVIA_API_TOKEN=\(.*\)/header = "Authorization: Bearer \1"/p' .env | curl -sS --cacert certs/ca.crt -K - -w '\nHTTP %{http_code}\n' "$@"; }
seguro() { [[ "$1" =~ ^[A-Za-z0-9_-]+$ ]] || { echo "valor inválido: $1" >&2; exit 1; }; }

case "${1:-}" in
  criar)
    PARADA="${2:-3331}"; ONIBUS="${3:-BUS-023}"; seguro "$PARADA"; seguro "$ONIBUS"
    api -H 'Content-Type: application/json' "$BASE/solicitacoes" \
      -d "{\"id_usuario\":\"passageiro-teste\",\"id_onibus\":\"$ONIBUS\",\"id_parada\":\"$PARADA\"}" ;;
  status)
    seguro "${2:?informe o número do pedido}"; api "$BASE/solicitacoes/$2" ;;
  *) grep '^# ' "$0" >&2; exit 1 ;;
esac
