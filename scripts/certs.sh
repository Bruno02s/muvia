#!/usr/bin/env bash
# Gera o que a conexão segura (wss) entre a placa e o Node-RED precisa:
#   certs/ca.{key,crt}          autoridade certificadora própria (criada uma vez)
#   nodered/certs/server.*      certificado do Node-RED, válido para o IP atual do PC
#   muvia/certificado_ca.h      a CA embutida no firmware
#   .env                        token da placa e senha do editor (criados uma vez)
# Rode de novo sempre que o IP do PC mudar.
# Uso: scripts/certs.sh [ip_do_pc]
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077

IP="${1:-$(ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p')}"
[[ "$IP" =~ ^[0-9]+(\.[0-9]+){3}$ ]] || { echo "IP inválido: '$IP' (passe como argumento)" >&2; exit 1; }

if [ ! -f .env ]; then
  aleatorio() { head -c "$1" /dev/urandom | od -An -tx1 | tr -d ' \n'; }
  printf 'MUVIA_WS_TOKEN=%s\nMUVIA_ADMIN_SENHA=%s\n' "$(aleatorio 24)" "$(aleatorio 8)" > .env
  echo ".env criado (token da placa e senha do editor)"
fi

mkdir -p certs nodered/certs
docker run --rm -v "$PWD":/w -w /w -e IP="$IP" -e DONO="$(id -u):$(id -g)" alpine:3 sh -euc '
  apk add --no-cache openssl >/dev/null
  umask 077
  if [ ! -f certs/ca.key ]; then
    openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 3650 \
      -subj "/CN=Muvia CA" -addext "keyUsage=critical,keyCertSign,cRLSign" \
      -keyout certs/ca.key -out certs/ca.crt 2>/dev/null
  fi
  openssl req -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -subj "/CN=muvia-nodered" \
    -keyout nodered/certs/server.key -out /tmp/server.csr 2>/dev/null
  printf "subjectAltName=IP:%s,IP:127.0.0.1,DNS:localhost\nbasicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\n" "$IP" > /tmp/ext
  openssl x509 -req -in /tmp/server.csr -CA certs/ca.crt -CAkey certs/ca.key -CAcreateserial \
    -days 825 -extfile /tmp/ext -out nodered/certs/server.crt 2>/dev/null
  chown -R "$DONO" certs nodered/certs
'

{
  echo "// Gerado por scripts/certs.sh: CA que assina o certificado do Node-RED. Não edite."
  echo "#pragma once"
  echo
  echo 'const char CERTIFICADO_CA[] = R"PEM('
  cat certs/ca.crt
  echo ')PEM";'
} > muvia/certificado_ca.h

echo "certificado do servidor gerado para $IP"
echo "agora: SERVIDOR_IP = \"$IP\" no muvia/segredos.h, 'docker compose up -d --force-recreate nodered' e regravar a placa"
