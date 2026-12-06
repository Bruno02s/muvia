# Muvia (app)

App para passageiros com deficiência visual pedirem o ônibus na parada. Backend: projeto `muvia`
(Node-RED + PostgreSQL), que precisa estar de pé.

```bash
scripts/env.sh                 # 1ª vez: cria o .env com o token da API
docker compose up --build      # Expo (porta 8090, QR code) e proxy da API (porta 8091)

docker run --rm -u 1000:1000 -e HOME=/tmp -v "$PWD":/app -w /app node:24-alpine npm test
```

O proxy (`proxy/proxy.mjs`) é só para o Expo Go, que não aceita a CA do Muvia: o trecho entre o
celular e o PC vai sem criptografia. Para uso fora de uma rede sua, gerar development build e
apontar `EXPO_PUBLIC_API_URL` direto para o HTTPS.

## Documentação

- [Como o app funciona](docs/funcionamento.md): telas, avisos do ônibus e acessibilidade.
- [Identidade visual](docs/identidade-visual.md): cores, logo e botões.
