"""App simulado do Muvia: faz o caminho do passageiro usando só a API. Rodar com scripts/app.sh."""
import json
import os
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = "https://localhost:1880"
TOKEN = os.environ["MUVIA_API_TOKEN"]
CONTEXTO = ssl.create_default_context(cafile="/ca.crt")


def api(caminho, corpo=None):
    pedido = urllib.request.Request(
        BASE + caminho,
        data=json.dumps(corpo).encode() if corpo else None,
        headers={"Authorization": "Bearer " + TOKEN, "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(pedido, context=CONTEXTO, timeout=10) as resposta:
            return json.load(resposta)
    except urllib.error.HTTPError as erro:
        sys.exit(f"A API respondeu {erro.code}: {erro.read().decode(errors='replace')}")
    except urllib.error.URLError as erro:
        sys.exit(f"Sem conexão com o Node-RED ({erro.reason}). Ele está de pé? docker compose up -d")


def escolher(pergunta, total, padrao):
    while True:
        try:
            resposta = input(f"{pergunta} [{padrao}]: ").strip() or str(padrao)
        except EOFError:  # sem terminal: usa o padrão
            print(padrao)
            return padrao - 1
        if resposta.isdigit() and 1 <= int(resposta) <= total:
            return int(resposta) - 1
        print(f"Digite um número de 1 a {total}.")


def main():
    # Posição do passageiro. No app de verdade vem do GPS do celular.
    lat, lon = (float(sys.argv[1]), float(sys.argv[2])) if len(sys.argv) > 2 else (-3.7733, -38.4816)

    paradas = api(f"/paradas?lat={lat}&lon={lon}&raio=400")
    if not paradas:
        sys.exit("Nenhuma parada a até 400 m.")
    print(f"\nParadas perto de {lat}, {lon}:")
    for i, p in enumerate(paradas, 1):
        p["onibus"] = api("/onibus?parada=" + urllib.parse.quote(p["id_parada"]))
        marca = "  <- " + ", ".join(o["id_onibus"] for o in p["onibus"]) if p["onibus"] else ""
        print(f"  {i}. {p['nome']} ({p['distancia_m']} m) linhas {', '.join(p['linhas'])}{marca}")
    com_onibus = [i for i, p in enumerate(paradas, 1) if p["onibus"]]
    if not com_onibus:
        sys.exit("Nenhum ônibus com placa passa por essas paradas.")
    while True:
        parada = paradas[escolher("Em qual parada você está?", len(paradas), com_onibus[0])]
        if parada["onibus"]:
            break
        print("Nenhum ônibus com placa passa nela; escolha uma marcada com <-.")

    onibus = parada["onibus"]
    print("\nÔnibus que passam nela:")
    for i, o in enumerate(onibus, 1):
        estado = "conectado" if o["conectado"] else "sem sinal"
        print(f"  {i}. {o['id_onibus']}: linha {o['numero']}, {o['linha']} ({estado})")
    escolhido = onibus[escolher("Qual ônibus?", len(onibus), 1)]

    pedido = api("/solicitacoes", {"id_usuario": "passageiro-teste", "id_onibus": escolhido["id_onibus"],
                                   "id_parada": parada["id_parada"]})
    print(f"\nPedido {pedido['id']} registrado. Acompanhando (Ctrl+C para sair)...")

    anterior = None
    fim = time.monotonic() + 600
    while time.monotonic() < fim:
        s = api(f"/solicitacoes/{pedido['id']}")
        if s["status"] == "concluida":
            print("Concluído: o motorista foi avisado.")
            return
        o = s.get("onibus")
        if not o:
            texto = "aguardando a posição do ônibus"
        elif o["ja_passou"]:
            texto = "o ônibus já passou da parada (na simulação, aperte o reset da placa)"
        else:
            texto = f"ônibus a {o['ate_a_parada_m']} m, {o['paradas_antes']} parada(s) antes da sua"
        linha = f"{s['status']}: {texto}"
        if linha != anterior:
            print(linha)
            anterior = linha
        time.sleep(2)
    print("Parei de acompanhar após 10 min. O pedido continua pendente.")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nSaindo. Um pedido já criado continua pendente.")
