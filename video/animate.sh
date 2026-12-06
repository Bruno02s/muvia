#!/bin/sh
# Roda uma ferramenta da skill animate em Docker, a partir de video/.
# Ex.: video/animate.sh build pieces/muvia
# A skill fica em .claude/skills/animate (cópia do repositório cth9191/animate, versão 0.4.0).
set -eu
raiz="$(cd "$(dirname "$0")/.." && pwd)"
skill="${ANIMATE_SKILL:-$raiz/.claude/skills/animate}"
[ -d "$skill" ] || { echo "Skill animate não encontrada em $skill" >&2; exit 1; }
docker image inspect muvia-video >/dev/null 2>&1 || docker build -t muvia-video "$raiz/video"
ferramenta="$1"; shift
exec docker run --rm -u "$(id -u):$(id -g)" -v "$raiz":/app -v "$skill":/skill:ro muvia-video \
  node "/skill/tools/$ferramenta.mjs" "$@"
