#!/usr/bin/env bash
# Gera muvia/trajeto.h (posições da simulação do ônibus) a partir do trajeto real na base.
# Só o trecho que chega na parada escolhida: de ANTES metros antes até DEPOIS metros depois.
# Uso: scripts/trajeto.sh [shape_id] [ordem_da_parada] [antes_m] [depois_m] [passo_m]
#      ex.: scripts/trajeto.sh shape0806-I 22 300 100 20
set -euo pipefail
cd "$(dirname "$0")/.."

SHAPE="${1:-shape0806-I}"
ORDEM="${2:-22}"
ANTES="${3:-300}"
DEPOIS="${4:-100}"
PASSO="${5:-20}"
[[ "$SHAPE" =~ ^[A-Za-z0-9_-]+$ ]] || { echo "shape_id inválido" >&2; exit 1; }
[[ "$ORDEM$ANTES$DEPOIS$PASSO" =~ ^[0-9]+$ ]] || { echo "ordem e distâncias devem ser números" >&2; exit 1; }

docker compose exec -T db psql -U muvia -d muvia -tAF' ' -v ON_ERROR_STOP=1 -c \
  "select lat, lon, replace(parada, ' ', '_') from gtfs.linha_paradas where trajeto = '$SHAPE' and ordem = $ORDEM limit 1" \
  -c "select shape_pt_lat, shape_pt_lon from gtfs.shapes where shape_id = '$SHAPE' order by shape_pt_sequence" |
python3 -I -c '
import sys, math
shape, ordem = sys.argv[1], int(sys.argv[2])
antes, depois, passo = map(float, sys.argv[3:6])
linhas = [l.split() for l in sys.stdin if l.strip()]
if len(linhas) < 3 or len(linhas[0]) != 3: sys.exit("trajeto ou parada não encontrados")
parada, nome = tuple(map(float, linhas[0][:2])), linhas[0][2].replace("_", " ")
pts = [tuple(map(float, l)) for l in linhas[1:]]

def metros(a, b):
    return 111194.9 * math.hypot(b[0] - a[0], (b[1] - a[1]) * math.cos(math.radians(a[0])))

# Um ponto a cada `passo` metros ao longo do desenho do trajeto.
saida, falta, total = [pts[0]], passo, 0.0
for a, b in zip(pts, pts[1:]):
    d = metros(a, b); total += d; andado = 0.0
    while d - andado >= falta:
        andado += falta; f = andado / d
        saida.append((a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])))
        falta = passo
    falta -= d - andado
saida.append(pts[-1])

# Recorta o trecho em volta do ponto do trajeto mais próximo da parada.
alvo = min(range(len(saida)), key=lambda i: metros(parada, saida[i]))
saida = saida[max(0, alvo - round(antes / passo)):alvo + round(depois / passo) + 1]

print(f"// Gerado por scripts/trajeto.sh a partir do GTFS da ETUFOR. Não edite.")
print(f"// {shape}, parada {ordem} ({nome}): {antes:.0f} m antes a {depois:.0f} m depois, um ponto a cada {passo:.0f} m.")
print("#pragma once\n")
print(f"const int PASSO_TRAJETO_M = {passo:.0f};")
print("const double TRAJETO[][2] = {  // {latitude, longitude}")
for lat, lon in saida: print(f"    {{{lat:.6f}, {lon:.6f}}},")
print("};")
print("const int TOTAL_PONTOS = sizeof(TRAJETO) / sizeof(TRAJETO[0]);")
' "$SHAPE" "$ORDEM" "$ANTES" "$DEPOIS" "$PASSO" > muvia/trajeto.h.tmp
mv muvia/trajeto.h.tmp muvia/trajeto.h
echo "muvia/trajeto.h: $(grep -c '^    {' muvia/trajeto.h) pontos de $SHAPE até a parada $ORDEM"
