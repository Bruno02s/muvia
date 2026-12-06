# Muvia — plano de implementação

Plano em etapas mínimas. Cada etapa deixa algo funcionando e testável, e destrava a próxima.
O app fica simulado até o fim (curl / Node-RED); só vira app de verdade na etapa 8.
Referência: `Muvia_Documento_Tecnico_Integracao.docx` (RF-xx / RNF-xx).

Fluxo alvo:

    App (simulado) -> Node-RED <== WebSocket ==> ESP32-S3 (GPS + buzzer)

Decisões de base (mudar só com motivo):

- **WebSocket direto entre a placa e o Node-RED, sem broker (sem Mosquitto).**
  A placa abre a conexão (cliente) e o Node-RED a mantém aberta (servidor); por ela a placa envia
  posição e o Node-RED envia comandos. Como é a placa quem conecta, não precisa descobrir o IP dela.
- **A placa precisa reconectar o WebSocket sozinha.** Se o Wi-Fi ou o socket cair, ela refaz a conexão
  (ver etapa 2). A causa das quedas de Wi-Fi na UNIFOR continua sem diagnóstico.
- **Cabeçalho fixo em toda mensagem da placa** (ver tabela abaixo).
- **Tudo em Docker** (`compose.yaml`): só o Node-RED, na mesma pasta do arduino-cli.
- **Sem TLS/auth no começo.** Entram na etapa 9, quando o fluxo já funciona (RNF-02).
- **Rede de teste: hotspot do celular ou roteador próprio, PC e placa na mesma rede.**
  A UNIFOR deu `NO_AP_FOUND` e quedas; não depender dela para validar a integração.

## Formato das mensagens (JSON)

Toda mensagem **da placa** carrega o mesmo cabeçalho fixo, e depois os campos do tipo:

| Campo | Exemplo | Observação |
|---|---|---|
| `id` | `"BUS-023"` | Identifica o ônibus/placa (campo `codigo` do doc) |
| `ip` | `"192.168.43.20"` | IP atual da placa (útil para debug; muda a cada reconexão) |
| `lat` | `-3.7689` | Decimal; `null` enquanto não houver fix de GPS |
| `lon` | `-38.4816` | Decimal; `null` enquanto não houver fix de GPS |
| `tipo` | `"posicao"` | `posicao`, `ack` ou `hello` |
| `ts` | `"2026-10-27T21:40:00Z"` | Quando houver hora válida (GPS/NTP) |

Exemplos:

    placa -> Node-RED  {"id":"BUS-023","ip":"192.168.43.20","lat":-3.7689,"lon":-38.4816,"tipo":"posicao"}
    Node-RED -> placa  {"tipo":"comando","acao":"buzzer","ms":2000}
    placa -> Node-RED  {"id":"BUS-023","ip":"192.168.43.20","lat":-3.7689,"lon":-38.4816,"tipo":"ack","acao":"buzzer","ok":true}

Como o Node-RED usa o cabeçalho: guarda `id -> conexão` no contexto a cada mensagem recebida
(é assim que ele sabe a qual placa mandar o comando).
O `id` fica em constante no topo do sketch.

---

## Etapa 0 — Wi-Fi da placa (quase pronta)

- **Objetivo:** placa conecta numa rede e mostra o estado no LED.
- **Feito:** sketch com LED amarelo/verde/vermelho, máquina de estados, log do motivo de queda,
  tolerância de 5 s antes de reiniciar a busca.
- **Falta:** decidir a rede de teste (hotspot) e tirar SSID/senha do código (ver etapa 2).
- **Em aberto:** causa das quedas na UNIFOR (`NO_AP_FOUND`, quedas após minutos) não foi confirmada.
- **Pronto quando:** a placa fica verde por 10 min seguidos na rede escolhida.

## Etapa 1 — Node-RED no ar, com endpoint WebSocket (sem placa)

**Status: concluída (2026-10-28).** `docker compose up -d nodered`; fluxo em `nodered/flows.json`.

- **Objetivo:** o núcleo rodando em Docker, aceitando conexões WebSocket.
- **Fazer:**
  - Adicionar `nodered` (nodered/node-red, volume `./nodered:/data`, porta 1880) ao `compose.yaml`.
  - Fluxo mínimo: `websocket in` (listener em `/ws/bus`) -> `debug`.
- **Pronto quando:** um cliente de teste (`websocat`/`wscat` em container) conecta em
  `ws://localhost:1880/ws/bus`, envia um JSON e ele aparece no debug.
- **Depende de:** nada. Pode ser feita em paralelo com a etapa 0.

## Etapa 2 — Placa conecta no WebSocket e envia o cabeçalho (dado falso)

**Status: concluída (2026-10-28).** Cabeçalho chega a cada 2 s; ao reiniciar o container do Node-RED
a placa reconectou em ~1 s e mandou novo `hello`. Biblioteca: `WebSockets` 2.7.2.

- **Objetivo:** provar a ponte placa -> Node-RED, com coordenada fixa.
- **Fazer:**
  - Biblioteca de WebSocket cliente para ESP32 (ex.: `WebSockets` de Markus Sattler ou `ArduinoWebsockets`).
  - `segredos.h` (no `.gitignore`) com SSID, senha e IP do PC (IP do Node-RED).
  - Ao conectar, enviar `tipo:"hello"` com o cabeçalho; depois `tipo:"posicao"` a cada 2 s.
  - Reconexão: se o socket cair, tentar de novo com espera crescente, sem travar o `loop()`
    (o LED de estado continua); manter `ping` periódico para detectar conexão morta.
  - Liberar a porta 1880 no firewall do PC, se precisar.
- **Pronto quando:** o cabeçalho (`id`, `ip`, `lat`, `lon`) chega a cada 2 s no debug do Node-RED,
  e continua chegando depois de reiniciar o container do Node-RED (a placa reconecta sozinha).
- **Depende de:** 0 e 1.

## Etapa 3 — Node-RED manda, placa obedece (buzzer)

**Status: feita com LED no lugar do buzzer (2026-10-28).** Comando `buzzer` faz o LED piscar em azul
pelo tempo pedido (`ms`) e depois volta à cor do Wi-Fi; a placa responde com `ack`. Há também o
botão `alerta manual BUS-023` no Node-RED. **Pendente:** ligar o buzzer real e trocar o pisca do LED
pelo acionamento do pino (a função é `iniciarAlerta`/`atualizarAlerta` no sketch).

- **Objetivo:** fechar o ciclo de ida e volta com o atuador (RF-08/RF-09).
- **Fazer:**
  - Ligar o buzzer num GPIO livre (pino em constante no topo do sketch).
  - Node-RED guarda `id -> conexão` e, num botão `inject`, envia o comando à placa certa.
  - Placa recebe `comando`/`buzzer`, toca por `ms` e responde com `ack` (com o cabeçalho).
- **Pronto quando:** clicar no botão faz o buzzer tocar e o `ack` aparece no debug.
- **Depende de:** 2.

## Etapa 4 — Lógica de proximidade no Node-RED (posição simulada)

**Status: concluída (2026-10-28).** O sketch simula o ônibus a 50, 40, 30, 20 e 10 m da parada (5 s em cada),
enviando a posição a cada 2 s. O Node-RED calcula o Haversine e, com raio de 15 m, manda o alerta uma única
vez, quando o ônibus chega a 10 m. A parada ainda está fixa no código (`nodered/flows.json` e `muvia.ino`);
vira cadastro na etapa 6.

- **Objetivo:** o Node-RED decide sozinho quando alertar (RF-07/RF-08), sem GPS real ainda.
- **Fazer:**
  - Cadastro de uma parada fixa (nome, lat, lon, raio) em arquivo/contexto do Node-RED.
  - Função com Haversine: distância ônibus-parada a cada `posicao` recebida (ignorar `lat/lon` nulos).
  - Se distância <= raio, enviar o comando uma única vez (não disparar a cada mensagem).
  - Simular a aproximação com uma lista de pontos no sketch ou um cliente de teste.
- **Pronto quando:** posições distantes não fazem nada; ao cruzar o raio o buzzer toca uma vez.
- **Depende de:** 3.

## Etapa 5 — GPS real (NEO-6M)

**Adiada para o final (decisão de 2026-12-05).** Até lá a posição do ônibus segue simulada no sketch.
O GPS do **celular** é usado de verdade quando o app for feito (etapa 8).

**Iniciada (2026-12-05):** NEO-6M ligado na UART1 (TX do módulo no GPIO 18, RX no GPIO 17, VCC no 3V3);
o buzzer passou para o GPIO 14. O sketch lê o GPS com TinyGPSPlus 1.0.3; sem fix manda `lat`/`lon` `null`
e o LED fica ciano em vez de verde. O Node-RED avisa no log só quando o sinal do GPS some ou volta.
**Pausada (2026-12-05, decisão do usuário):** o módulo (GY-GPS6MV2) ficou ligado, mas nenhum dado chegou
nos GPIO 17/18 em nenhuma combinação de fios e velocidade (a placa testa sozinha e manda o diagnóstico
ao Node-RED). Suspeita: fio de dados no pino TX/RX da placa ou falta de contato/energia; não confirmado.
De volta à posição simulada, agora como **modo de demonstração** (`MODO_DEMO = true`): o sketch gera
frases NMEA (`$GPRMC`/`$GPGGA`, com checksum) a partir de `trajeto.h` e as entrega ao TinyGPSPlus, o mesmo
caminho do GPS real. Para retomar: medir 3,3 V entre VCC e GND no
módulo, ver `$GP...` no monitor a 9600 e pôr `MODO_DEMO = false`.

- **Objetivo:** trocar a coordenada falsa pela real (RF-06).
- **Fazer:**
  - Ligar o NEO-6M em um UART livre do ESP32-S3; ler NMEA (TinyGPSPlus) e converter para decimal.
  - Sem fix válido (`gps.location.isValid()`), enviar `lat`/`lon` como `null` e indicar no LED.
  - Testar a céu aberto: GPS não pega fix dentro de casa.
- **Pronto quando:** a posição no debug bate com a do celular (erro de poucos metros) e a etapa 4
  dispara o buzzer ao andar com o dispositivo até a parada de teste.
- **Depende de:** 4. (Pode ser antecipada se o GPS chegar antes; não bloqueia as etapas 6-7.)

## Etapa 6 — Solicitação e status (API para o app, ainda via curl)

Passos: **6.1** Node-RED ligado à base + ônibus cadastrado; **6.2** simulação no trajeto real e próxima parada;
**6.3** pedido e status (com token); **6.4** alerta só com pedido ativo, na parada pedida.

**6.2 concluído (2026-12-05):** a placa simula só o trecho real da 806 que chega na parada escolhida
(300 m antes a 100 m depois, um ponto a cada 2 s, para no fim; reset repete; outra parada:
`scripts/trajeto.sh shape0806-I <ordem>`). O Node-RED calcula a próxima parada pelo desenho do trajeto
(`nodered/geo.js`, conferido nos 549 trajetos da base).

**6.3 concluído (2026-12-05):** `POST /solicitacoes` e `GET /solicitacoes/:id` com
`Authorization: Bearer $MUVIA_API_TOKEN`; pedidos na tabela `muvia.solicitacoes` (direto no PostgreSQL,
já que a base existe); status `registrada` → `monitorando`. Testar com `scripts/pedido.sh criar|status`.

**Identificação (2026-12-05, decisão do usuário):** o `id` do cabeçalho é o da **placa** (`ESP-xxxxxx`, tirado
do chip; a placa atual é `ESP-31A014`), não o do ônibus. A tabela `muvia.placas` liga placa a ônibus
(`scripts/placa.sh vincular|listar`). O pedido é por ônibus; só ônibus com placa aceita pedido.

**6.4 concluído (2026-12-05) — etapa 6 completa:** o alerta só sai com pedido pendente, quando o ônibus
está a até 50 m (pela rua, `ALERTA_DISTANCIA_M` no fluxo) da parada pedida.
`alerta_acionado` ao enviar o comando (grava `alerta_em`), `concluida` no `ack` da placa. Testado na placa:
sem pedido não toca; dois pedidos na mesma parada, um bip. Cancelamento pelo app (`DELETE /solicitacoes/:id`) e expiração em 60 min (ver fechamento).
Decisão do usuário: sem pedido pendente o Node-RED não monitora (não calcula próxima parada nem registra
posição no log; só consulta se há pedido).
A distância agora é medida pelo trajeto, não em linha reta (Haversine) como no documento técnico.

**Fechamento (2026-12-05):** o alerta passou de 40 para **50 m**, para o motorista e para o passageiro
(`ALERTA_DISTANCIA_M` no fluxo e `PERTO_M` no app, sempre juntos). Pedido sem alerta depois de **60 min**
vira `expirada`: o Node-RED confere a cada minuto (nó "expira pedidos") e o app avisa
"Pedido encerrado após uma hora sem ônibus. Faça um novo pedido.". Testado com um pedido envelhecido no banco.

**6.1 concluído (2026-12-05):** `node-red-contrib-postgresql` 0.16.2; tabela `muvia.onibus` (`db/init/muvia.sql`),
com `BUS-023` na linha 806, ida; o fluxo lista as 32 paradas no log ao subir.

**Base de dados pronta (2026-12-05):** PostgreSQL (`db` no compose) com o GTFS oficial da ETUFOR;
importar/atualizar com `scripts/dados.sh`. Usar `gtfs.stops`, `gtfs.routes`, `gtfs.linha_paradas` e
`gtfs.paradas_proximas(lat, lon, raio_m)` no lugar de paradas fixas. Limites do feed: calendário
03/04 a 03/07/2026, 45 linhas sem viagem, 160 paradas sem linha, sem dados de acessibilidade.

- **Objetivo:** o fluxo de pedido do passageiro (RF-03/RF-04/RF-05/RF-10).
- **Fazer:**
  - Endpoints no Node-RED (`http in`):
    - `POST /solicitacoes` `{id_usuario, id_onibus, id_parada}` -> cria solicitação, status `registrada`.
    - `GET /solicitacoes/:id` -> status atual.
  - Node-RED só monitora/alerta o ônibus que tem solicitação ativa; status evolui:
    `registrada` -> `monitorando` -> `alerta_acionado` -> `concluída` (o `ack` da placa dispara o último).
  - Persistir em memória/arquivo primeiro; banco real fica para depois.
- **Pronto quando:** um script `curl` cria o pedido, a posição chega, o buzzer toca, e `GET` mostra
  `alerta_acionado` e depois `concluída`.
- **Depende de:** 4.

## Etapa 7 — App simulado

**Concluída (2026-12-05):** `GET /paradas?lat=&lon=&raio=` (até 20, com as linhas; raio padrão 300 m, máx. 2000; `com_onibus=1`
só paradas com ônibus equipado)
e `GET /onibus[?parada=]` (ônibus com placa; `conectado` = falou nos últimos 10 s), com o mesmo token e dados
reais da base (no lugar dos dados fixos previstos abaixo). App simulado: `scripts/app.sh [lat lon]`.
Na simulação ainda é preciso o reset da placa para o ônibus se aproximar de novo.

- **Objetivo:** ter um "cliente" que usa a API como o app usaria, sem escrever o app.
- **Fazer:**
  - Script (ou dashboard simples do Node-RED) que lista paradas, escolhe linha/parada, cria a solicitação
    e faz polling do status.
  - Endpoints `GET /paradas?lat=&lon=&raio=` e `GET /onibus` (RF-02/RF-03) com dados fixos de demonstração;
    `GET /onibus` lista os `id` das placas conectadas (vindos do cabeçalho).
- **Pronto quando:** o ciclo completo roda de ponta a ponta sem editar nada à mão.
- **Depende de:** 6.

## Etapa 8 — App de verdade (últimas etapas)

**Iniciada (2026-12-05):** React Native com Expo SDK 58 em `app/`
(Docker no formato do prisma_mobile, Metro na porta 8090, teste pelo Expo Go). Só o esqueleto.
**Primeira versão (2026-12-05):** procurar paradas a até 1 km (GPS do celular ou local de demonstração), escolher
parada e ônibus, acompanhar e cancelar; TalkBack/voz e vibração. No Expo Go a API passa por um proxy de
desenvolvimento (porta 8091, sem criptografia no trecho celular-PC); development build tiraria o proxy.
Novo na API: `DELETE /solicitacoes/:id` (status `cancelada`). Faltam: teste no celular com TalkBack,
retomar pedido se o app fechar.
O app lista todas as paradas próximas (não só as com ônibus do Muvia), 5 por vez, marcando as equipadas.
Decisão do usuário: escolhe-se a parada e, dentro dela, a **linha** (`GET /linhas?parada=`); o app converte a
linha no ônibus equipado.
Decisão do usuário: o app não mostra informação que só serve à equipe (ex.: se há ônibus equipado).
Decisão do usuário: **sem comando de voz**; a navegação é por toque falado (um toque diz o que é, o
seguinte confirma; com TalkBack, vale o gesto dele).

- **Objetivo:** trocar o cliente simulado pelo app acessível (RF-01/RF-02/RF-03, RNF-05).
- **Fazer:** app (React Native ou Flutter) consumindo exatamente os endpoints da etapa 7,
  com TalkBack, TTS e GPS do celular. Como o contrato da API já está testado, o app só implementa a interface.
- **Pronto quando:** pedido feito por toque falado no celular faz o buzzer tocar na placa.
- **Depende de:** 7.

## Etapa 9 — Robustez e requisitos não funcionais

**Status: parcial (2026-12-05).** Feito, antecipado das etapas seguintes:
- LED roxo piscando quando há Wi-Fi mas não há Node-RED (verde só com os dois).
- TLS (`wss://` e editor em `https://localhost:1880`) com CA própria; a placa recusa CA estranha e IP errado.
- Token no WebSocket (`MUVIA_WS_TOKEN`) e login no editor (`admin` / `MUVIA_ADMIN_SENHA`), ambos no `.env`.
- **IP do PC mudou:** `scripts/certs.sh`, atualizar `SERVIDOR_IP` no `segredos.h`,
  `docker compose up -d --force-recreate nodered`, compilar e gravar.
- Compilar/gravar com `--fqbn esp32:esp32:esp32s3:CDCOnBoot=cdc`.
- Onde este plano diz `ws://` ou "sem TLS/auth" nas etapas anteriores, vale agora `wss://` com token.

Falta: os demais itens abaixo (JWT da API depende da etapa 6).

- **Objetivo:** cobrir o que o doc exige e foi adiado.
- **Fazer, em ordem de valor para a demo:**
  - Comportamento sem GPS/Wi-Fi (R-01); alerta no Node-RED quando o ônibus para de enviar dados.
  - Suavização/validação de GPS (R-02, seção 3.3): descartar coordenadas inválidas e duplicadas.
  - TLS (`wss://`) e autenticação do socket (RNF-02); JWT na API (seção 4.1).
  - Banco (PostgreSQL ou MongoDB, em Docker) no lugar da memória/arquivo.
  - Vários ônibus ao mesmo tempo (RNF-03): o `id` do cabeçalho já separa as conexões, falta testar com 2 simulados.
  - Testes de carga, usabilidade e LGPD (seções 4.2 e 6.3).

---

## Ordem e dependências

Ordem de execução a partir de 2026-12-05 (os números das etapas não mudaram):

    6 (solicitação e status) -> 7 (app simulado) -> 8 (app, GPS do celular) -> 5 (GPS da placa) -> 9 (o que faltar)

Etapas 0 a 4 já foram feitas (0 sem a verificação de 10 min). Nenhuma das etapas 6 a 8 precisa do GPS da placa.
