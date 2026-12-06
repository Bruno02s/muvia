#!/usr/bin/env bash
# Gera compile_commands.json para o clangd (nvim) a partir do arduino-cli no Docker.
# Uso: scripts/compdb.sh [sketch_dir] [fqbn]
set -euo pipefail
cd "$(dirname "$0")/.."

SKETCH="${1:-muvia}"
FQBN="${2:-esp32:esp32:esp32s3}"

docker compose run --rm arduino compile --fqbn "$FQBN" \
  --build-path /app/.arduino/build --only-compilation-database "$SKETCH"

# Dentro do container os caminhos são /app e /data; no host, são estes:
python3 -I - "$PWD" <<'PY'
import json, sys, pathlib
root = pathlib.Path(sys.argv[1])
db = root / ".arduino/build/compile_commands.json"
text = db.read_text().replace("/app", str(root)).replace("/data", str(root / ".arduino/data"))
entries = json.loads(text)
# O arduino-cli compila <sketch>.ino.cpp (gerado); o nvim edita o .ino de verdade.
extra = []
for e in entries:
    f = pathlib.Path(e["file"])
    if f.name.endswith(".ino.cpp") and "sketch" in f.parts:
        ino = root / f.name.removesuffix(".cpp")
        ino = next(root.glob(f"*/{f.name.removesuffix('.cpp')}"), ino)
        extra.append({**e, "file": str(ino)})
(root / "compile_commands.json").write_text(json.dumps(entries + extra, indent=1))
PY
echo "compile_commands.json atualizado"
