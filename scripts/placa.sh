#!/usr/bin/env bash
# Diz ao servidor em que ônibus cada placa está.
# Uso: scripts/placa.sh listar
#      scripts/placa.sh vincular <id_placa> <id_onibus>    ex.: vincular ESP-1A2B3C BUS-023
# A placa mostra o ID dela no log do Node-RED enquanto não está vinculada.
set -euo pipefail
cd "$(dirname "$0")/.."

sql() { docker compose exec -T db psql -q -v ON_ERROR_STOP=1 -U muvia -d muvia "$@"; }

case "${1:-}" in
  listar)
    sql -c "select o.id as onibus, o.route_id as linha, o.trajeto, coalesce(p.id_placa, '(sem placa)') as placa
            from muvia.onibus o left join muvia.placas p on p.id_onibus = o.id order by o.id" ;;
  vincular)
    [[ "${2:-}" =~ ^[A-Za-z0-9_-]+$ && "${3:-}" =~ ^[A-Za-z0-9_-]+$ ]] || { echo "informe a placa e o ônibus" >&2; exit 1; }
    # Uma placa por ônibus: tira o vínculo anterior da placa e do ônibus.
    sql -1 -c "delete from muvia.placas where id_placa = '$2' or id_onibus = '$3'" \
           -c "insert into muvia.placas (id_placa, id_onibus) values ('$2', '$3')"
    echo "$2 vinculada ao $3" ;;
  *) grep '^# ' "$0" >&2; exit 1 ;;
esac
