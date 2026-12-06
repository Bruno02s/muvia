#!/bin/sh
# Gera as falas de pieces/<peça>/voice/script.json com o Gemini TTS (só as que faltam).
# Narrador: Achird. Celular: Vindemiatrix, filtrada como alto-falante de celular.
# Cada fala é conferida com o transcritor (muvia-whisper); se não disser o texto, é gerada de novo.
set -eu
cd "$(dirname "$0")/.."
peca="pieces/${1:-muvia}"
chave="$(mktemp)"; trap 'rm -f "$chave"' EXIT
grep -E '^GEMINI_LIVE_API_KEY=' ../.env > "$chave"
roda() { docker run --rm -u "$(id -u):$(id -g)" -v "$PWD":/v "$@" </dev/null; }
python3 -I -c 'import json,sys; [print(l["id"], l["voz"], l["text"], sep="\t") for l in json.load(open(sys.argv[1]))["lines"]]' "$peca/voice/script.json" |
while IFS="$(printf '\t')" read -r id voz texto; do
  [ -f "$peca/voice/$id.wav" ] && continue
  if [ "$voz" = celular ]; then nome=Vindemiatrix; else nome=Achird; fi
  for tentativa in 1 2 3 4; do
    roda --env-file "$chave" --entrypoint python3 muvia-video -I /v/ferramentas/voz.py "$nome" "/v/$peca/voice/$id.cru.wav" "$texto"
    printf '%s (tentativa %s): ' "$id" "$tentativa"
    if roda -v "$PWD/.cache":/cache muvia-whisper python -I /v/ferramentas/ouvir.py --confere "/v/$peca/voice/$id.cru.wav" "$texto" 2>/dev/null; then break; fi
    rm -f "$peca/voice/$id.cru.wav"
  done
  [ -f "$peca/voice/$id.cru.wav" ] || { echo "$id: nenhuma tentativa disse o texto certo" >&2; continue; }
  if [ "$voz" = celular ]; then
    # alto-falante de celular: corta graves e agudos, um pouco de compressão
    roda --entrypoint ffmpeg muvia-video -v error -y -i "/v/$peca/voice/$id.cru.wav" \
      -af "highpass=f=450,lowpass=f=4200,acompressor=threshold=-18dB:ratio=4,volume=2dB" "/v/$peca/voice/$id.wav"
    rm -f "$peca/voice/$id.cru.wav"
  else
    mv "$peca/voice/$id.cru.wav" "$peca/voice/$id.wav"
  fi
done
