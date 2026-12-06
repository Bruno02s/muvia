// Conecta na rede Wi-Fi (dados em segredos.h), abre um WebSocket seguro (wss, com token)
// com o Node-RED e envia a posição do ônibus a cada 2 s. O LED RGB onboard mostra o estado:
//   verde            -> Wi-Fi, Node-RED e GPS ok
//   ciano            -> Wi-Fi e Node-RED ok, GPS ainda sem sinal (a posição vai como null)
//   roxo piscando    -> Wi-Fi ok, mas sem Node-RED
//   amarelo piscando -> buscando/conectando o Wi-Fi
//   vermelho         -> Wi-Fi falhou (tenta de novo depois de um tempo)
// Quando o Node-RED manda o comando "buzzer", o buzzer dá um bip contínuo e o LED pisca
// em azul pelo tempo pedido (3 s), e depois o LED volta à cor do estado.
//
// A posição sai sempre da biblioteca do GPS (TinyGPSPlus), alimentada de um de dois jeitos:
//   MODO_DEMO = false -> o módulo NEO-6M (TX dele no GPIO 18, RX no GPIO 17, VCC no 3V3).
//   MODO_DEMO = true  -> frases NMEA ($GPRMC e $GPGGA) geradas aqui a partir do trecho real da
//                        linha 806 que chega na parada escolhida (trajeto.h), uma a cada envio;
//                        no fim do trecho o ônibus fica parado. Reset repete o teste.
// Assim a demonstração passa pelo mesmo caminho do GPS real: só muda de onde vêm as frases.
// Sem posição válida vai lat/lon null e o Node-RED ignora.

#include <TinyGPSPlus.h>
#include <WebSocketsClient.h>
#include <WiFi.h>
#include <esp_mac.h>

#include "certificado_ca.h"  // CERTIFICADO_CA, gerado por scripts/certs.sh
#include "segredos.h"        // WIFI_SSID, WIFI_SENHA, SERVIDOR_IP, SERVIDOR_PORTA, SERVIDOR_CAMINHO, WS_TOKEN
#include "trajeto.h"         // TRAJETO, TOTAL_PONTOS (scripts/trajeto.sh)

// O pino do LED vem da definição da placa (RGB_BUILTIN). Se a sua não tiver,
// defina o GPIO aqui (ex.: 48 na ESP32-S3-DevKitC v1.0, 38 na v1.1).
#ifndef RGB_BUILTIN
#define RGB_BUILTIN 48
#endif

// Identificação desta placa, tirada do próprio chip ("ESP-" + fim do MAC): o mesmo programa
// serve para todas. Em que ônibus ela está é cadastrado no servidor (scripts/placa.sh).
char PLACA_ID[11];

// Buzzer/speaker: um fio no GPIO e o outro no GND. O alerta o faz apitar junto com o LED.
// Passivo (precisa de onda): tom de BUZZER_HZ. Ativo (tem oscilador): basta nível alto, e
// fica mais alto e limpo assim; troque BUZZER_ATIVO para true se o seu for desse tipo.
const uint8_t BUZZER_PIN = 14;
const bool BUZZER_ATIVO = false;
const unsigned int BUZZER_HZ = 2000;

const unsigned long INTERVALO_POSICAO_MS = 2000;  // de quanto em quanto tempo envia ao Node-RED

// GPS NEO-6M na segunda porta serial (UART1). O TX do módulo entra no GPS_RX da placa.
const bool MODO_DEMO = true;  // false: lê o módulo (ligado, mas ainda sem dados; ver PLANO.md, etapa 5)
const uint8_t GPS_RX = 18;
const uint8_t GPS_TX = 17;
const uint32_t GPS_BAUD = 9600;                     // padrão de fábrica do NEO-6M
const unsigned long GPS_VELHO_MS = 3000;            // posição mais velha que isso não vale
const unsigned long GPS_LOG_MS = 10000;             // resumo do GPS no log serial

const unsigned long TIMEOUT_CONEXAO_MS = 15000;  // desiste da tentativa depois disso
const unsigned long ESPERA_RETRY_MS = 5000;      // tempo no vermelho antes de tentar de novo
const unsigned long PISCA_MS = 400;              // meio período do pisca amarelo
const unsigned long TOLERANCIA_QUEDA_MS = 5000;  // queda menor que isso o auto-reconnect resolve
const unsigned long ALERTA_PISCA_MS = 250;       // meio período do pisca azul do alerta

const unsigned long WS_RECONECTA_MS = 2000;  // intervalo entre tentativas do WebSocket
const unsigned long WS_PING_MS = 15000;      // ping periódico para detectar conexão morta
const unsigned long WS_PONG_MS = 3000;       // espera máxima pelo pong
const uint8_t WS_PERDAS_MAX = 2;             // pongs perdidos antes de dar a conexão por morta

const int BRILHO = 32;  // 0-255; o LED é forte, valores baixos poupam a vista

enum Estado { BUSCANDO, CONECTADO, FALHOU };

Estado estado = BUSCANDO;
unsigned long inicioEstado = 0;
unsigned long ultimoPisca = 0;
unsigned long quedaDesde = 0;  // 0 = sem queda em andamento
unsigned long ultimaPosicao = 0;
bool piscaLigado = false;
bool wsConectado = false;

// Ponto atual do trajeto da demonstração; só avança quando uma posição é enviada.
int pontoSim = 0;

// Alerta: bip contínuo e LED azul piscando por alertaDuracao ms.
bool alertaAtivo = false;
unsigned long alertaInicio = 0;
unsigned long alertaDuracao = 0;
unsigned long ultimoPiscaAlerta = 0;
bool alertaLigado = false;

// Cor do LED de estado da conexão; é restaurada quando o alerta termina.
uint8_t corR = 0, corG = 0, corB = 0;

WebSocketsClient ws;
TinyGPSPlus gps;
HardwareSerial serialGps(1);
unsigned long ultimoLogGps = 0;

// Há posição boa do GPS agora? (fix válido e recente)
bool gpsComFix() {
  return gps.location.isValid() && gps.location.age() < GPS_VELHO_MS;
}

// Procura o módulo enquanto não chega frase válida (um caractere solto pode ser ruído do fio):
// troca RX/TX (fios invertidos) e a velocidade, um jeito a cada 2,5 s, e fica no que deu certo. O jeito atual vai no diagnóstico ao Node-RED.
const uint32_t GPS_BAUDS[] = {GPS_BAUD, 38400, 4800, 115200};
const int GPS_JEITOS = 2 * (sizeof(GPS_BAUDS) / sizeof(GPS_BAUDS[0]));
int gpsJeito = 0;  // par = fios como pedidos (RX 18), ímpar = invertidos (RX 17); baud = GPS_BAUDS[jeito / 2]
unsigned long gpsJeitoDesde = 0;
uint8_t gpsRx() { return gpsJeito % 2 ? GPS_TX : GPS_RX; }
uint8_t gpsTx() { return gpsJeito % 2 ? GPS_RX : GPS_TX; }
uint32_t gpsBaud() { return GPS_BAUDS[gpsJeito / 2]; }

void procurarGps(unsigned long agora) {
  if (gps.passedChecksum() > 0 || agora - gpsJeitoDesde < 2500) return;
  gpsJeito = (gpsJeito + 1) % GPS_JEITOS;
  gpsJeitoDesde = agora;
  serialGps.end();
  serialGps.begin(gpsBaud(), SERIAL_8N1, gpsRx(), gpsTx());
}

// Lê o que chegou do módulo; a cada GPS_LOG_MS mostra um resumo. "caracteres: 0" quer dizer
// que nada chega do módulo: confira o fio do TX dele no GPIO 18 e a alimentação.
void lerGps(unsigned long agora) {
  while (serialGps.available()) gps.encode(serialGps.read());
  procurarGps(agora);
  if (agora - ultimoLogGps < GPS_LOG_MS) return;
  ultimoLogGps = agora;
  if (gpsComFix()) {
    Serial.printf("[gps] %.6f, %.6f, %u satélites, precisão (HDOP) %.1f\n", gps.location.lat(),
                  gps.location.lng(), gps.satellites.value(), gps.hdop.hdop());
  } else {
    Serial.printf("[gps] sem posição ainda; caracteres: %lu, satélites: %u, frases com erro: %lu\n",
                  gps.charsProcessed(), gps.satellites.isValid() ? gps.satellites.value() : 0,
                  gps.failedChecksum());
  }
}

// ---- Modo de demonstração: o ESP32 "recebe" do GPS frases NMEA geradas a partir do trajeto.
// Graus decimais -> "ddmm.mmmmm" (lat) ou "dddmm.mmmmm" (lon), como o GPS escreve.
void grauNmea(char *saida, size_t tam, double grau, int digitosGrau) {
  double a = fabs(grau);
  int g = (int)a;
  snprintf(saida, tam, "%0*d%08.5f", digitosGrau, g, (a - g) * 60.0);
}

// Fecha a frase com o checksum (XOR dos caracteres entre $ e *) e entrega à biblioteca.
void injetarFrase(const char *corpo) {
  uint8_t soma = 0;
  for (const char *c = corpo; *c; c++) soma ^= (uint8_t)*c;
  char frase[120];
  snprintf(frase, sizeof(frase), "$%s*%02X\r\n", corpo, soma);
  for (const char *c = frase; *c; c++) gps.encode(*c);
}

// Entrega ao TinyGPSPlus a posição do ponto atual do trajeto, como um GPS com 8 satélites.
// A hora conta a partir do ligamento (só precisa andar); a data é fixa.
void injetarPontoDemo() {
  double lat = TRAJETO[pontoSim][0], lon = TRAJETO[pontoSim][1];
  char la[16], lo[16], hora[12], corpo[100];
  grauNmea(la, sizeof(la), lat, 2);
  grauNmea(lo, sizeof(lo), lon, 3);
  unsigned long s = millis() / 1000;
  snprintf(hora, sizeof(hora), "%02lu%02lu%02lu.00", (s / 3600) % 24, (s / 60) % 60, s % 60);
  const char ns = lat < 0 ? 'S' : 'N', ew = lon < 0 ? 'W' : 'E';
  snprintf(corpo, sizeof(corpo), "GPRMC,%s,A,%s,%c,%s,%c,0.0,0.0,051226,,,A", hora, la, ns, lo, ew);
  injetarFrase(corpo);
  snprintf(corpo, sizeof(corpo), "GPGGA,%s,%s,%c,%s,%c,1,08,0.9,20.0,M,-10.0,M,,", hora, la, ns, lo, ew);
  injetarFrase(corpo);
}

// Verde com tudo ok; ciano quando o Node-RED está ok mas o GPS ainda não tem posição.
void corConectado() {
  if (gpsComFix()) {
    corEstado(0, BRILHO, 0);
  } else {
    corEstado(0, BRILHO, BRILHO);
  }
}

// Loga o motivo de cada desconexão (códigos 2/15/200+ = auth/AP, 8 = AP derrubou, 201 = rede sumiu)
void aoEventoWifi(arduino_event_id_t evento, arduino_event_info_t info) {
  if (evento == ARDUINO_EVENT_WIFI_STA_DISCONNECTED) {
    uint8_t motivo = info.wifi_sta_disconnected.reason;
    Serial.printf("[wifi] desconectou, motivo %d (%s), RSSI antes: %d\n", motivo,
                  WiFi.disconnectReasonName((wifi_err_reason_t)motivo), WiFi.RSSI());
  }
}

// Cor do estado da conexão. Durante um alerta só é guardada; o LED fica com o alerta.
void corEstado(uint8_t r, uint8_t g, uint8_t b) {
  corR = r;
  corG = g;
  corB = b;
  if (!alertaAtivo) neopixelWrite(RGB_BUILTIN, r, g, b);
}

// Liga/desliga o som. Desligado, o pino fica em LOW (silêncio também no buzzer ativo).
void buzzer(bool ligado) {
  if (ligado) {
    if (BUZZER_ATIVO) {
      pinMode(BUZZER_PIN, OUTPUT);
      digitalWrite(BUZZER_PIN, HIGH);
    } else {
      tone(BUZZER_PIN, BUZZER_HZ);
    }
    gpio_set_drive_capability((gpio_num_t)BUZZER_PIN, GPIO_DRIVE_CAP_3);  // máximo do pino (~40 mA)
  } else {
    noTone(BUZZER_PIN);
    pinMode(BUZZER_PIN, OUTPUT);
    digitalWrite(BUZZER_PIN, LOW);
  }
}

// Envia uma mensagem da placa. Todas levam o mesmo cabeçalho: id, ip, lat, lon, tipo.
// Os campos extras (ex.: ,"acao":"buzzer") entram em `extra`, já com a vírgula inicial.
void enviar(const char *tipo, const char *extra = "") {
  char lat[16] = "null", lon[16] = "null";
  if (gpsComFix()) {
    snprintf(lat, sizeof(lat), "%.7f", gps.location.lat());
    snprintf(lon, sizeof(lon), "%.7f", gps.location.lng());
  }
  char msg[256];
  snprintf(msg, sizeof(msg), "{\"id\":\"%s\",\"ip\":\"%s\",\"lat\":%s,\"lon\":%s,\"tipo\":\"%s\"%s}",
           PLACA_ID, WiFi.localIP().toString().c_str(), lat, lon, tipo, extra);
  ws.sendTXT(msg);
}

void iniciarAlerta(unsigned long ms) {
  alertaAtivo = true;
  alertaInicio = millis();
  alertaDuracao = ms;
  alertaLigado = false;
  ultimoPiscaAlerta = alertaInicio - ALERTA_PISCA_MS;  // já alterna na primeira passada
  buzzer(true);  // um bip contínuo até o fim do alerta
  Serial.printf("[alerta] bip contínuo e LED piscando por %lu ms\n", ms);
  enviar("ack", ",\"acao\":\"buzzer\",\"ok\":true");
}

void atualizarAlerta(unsigned long agora) {
  if (!alertaAtivo) return;
  if (agora - alertaInicio >= alertaDuracao) {
    alertaAtivo = false;
    buzzer(false);
    neopixelWrite(RGB_BUILTIN, corR, corG, corB);
    Serial.println("[alerta] fim, LED volta ao estado da conexão");
  } else if (agora - ultimoPiscaAlerta >= ALERTA_PISCA_MS) {
    ultimoPiscaAlerta = agora;
    alertaLigado = !alertaLigado;
    neopixelWrite(RGB_BUILTIN, 0, 0, alertaLigado ? BRILHO : 0);
  }
}

// Comando do Node-RED, ex.: {"tipo":"comando","acao":"buzzer","ms":10000}
void tratarComando(const char *json) {
  if (!strstr(json, "\"comando\"") || !strstr(json, "\"buzzer\"")) return;
  unsigned long ms = 2000;
  const char *p = strstr(json, "\"ms\":");
  if (p) ms = strtoul(p + 5, nullptr, 10);
  iniciarAlerta(ms);
}

void aoEventoWs(WStype_t tipo, uint8_t *dados, size_t tamanho) {
  switch (tipo) {
    case WStype_CONNECTED:
      wsConectado = true;
      Serial.printf("[ws] conectado em %s:%u%s\n", SERVIDOR_IP, SERVIDOR_PORTA, SERVIDOR_CAMINHO);
      corConectado();
      Serial.printf("[placa] %s\n", PLACA_ID);
      enviar("hello");
      ultimaPosicao = millis();
      break;
    case WStype_DISCONNECTED:
      if (wsConectado) Serial.println("[ws] desconectado, tentando de novo...");
      wsConectado = false;
      break;
    case WStype_TEXT: {
      char texto[160];
      size_t n = tamanho < sizeof(texto) - 1 ? tamanho : sizeof(texto) - 1;
      memcpy(texto, dados, n);
      texto[n] = '\0';
      Serial.printf("[ws] recebido: %s\n", texto);
      tratarComando(texto);
      break;
    }
    default:
      break;
  }
}

void iniciarWs() {
  ws.beginSslWithCA(SERVIDOR_IP, SERVIDOR_PORTA, SERVIDOR_CAMINHO, CERTIFICADO_CA);
  ws.setAuthorization("placa", WS_TOKEN);
  ws.onEvent(aoEventoWs);
  ws.setReconnectInterval(WS_RECONECTA_MS);
  ws.enableHeartbeat(WS_PING_MS, WS_PONG_MS, WS_PERDAS_MAX);
}

void iniciarConexao() {
  Serial.printf("conectando em \"%s\"...\n", WIFI_SSID);
  WiFi.disconnect();
  if (strlen(WIFI_SENHA) == 0) {
    WiFi.begin(WIFI_SSID);  // rede aberta
  } else {
    WiFi.begin(WIFI_SSID, WIFI_SENHA);
  }
  estado = BUSCANDO;
  inicioEstado = millis();
  ultimoPisca = inicioEstado;
  piscaLigado = true;
  corEstado(BRILHO, BRILHO, 0);
}

void setup() {
  Serial.begin(115200);
  uint8_t mac[6];
  esp_read_mac(mac, ESP_MAC_WIFI_STA);
  snprintf(PLACA_ID, sizeof(PLACA_ID), "ESP-%02X%02X%02X", mac[3], mac[4], mac[5]);
  buzzer(false);
  serialGps.begin(GPS_BAUD, SERIAL_8N1, GPS_RX, GPS_TX);
  Serial.printf("[gps] %s\n", MODO_DEMO ? "modo de demonstração: frases NMEA geradas do trajeto (trajeto.h)"
                                         : "lendo o NEO-6M no GPIO 18 (RX) / 17 (TX)");
  if (MODO_DEMO) injetarPontoDemo();  // o "hello" já sai com posição
  WiFi.onEvent(aoEventoWifi);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.setSleep(false);  // economia de energia do rádio é causa comum de quedas
  iniciarWs();
  iniciarConexao();
}

void loop() {
  unsigned long agora = millis();

  atualizarAlerta(agora);
  if (!MODO_DEMO) lerGps(agora);

  switch (estado) {
    case BUSCANDO:
      if (WiFi.status() == WL_CONNECTED) {
        estado = CONECTADO;
        ultimoPisca = agora;
        piscaLigado = true;
        corEstado(BRILHO, 0, BRILHO);  // fica verde quando o Node-RED responder
        Serial.print("conectado, IP: ");
        Serial.println(WiFi.localIP());
      } else if (agora - inicioEstado >= TIMEOUT_CONEXAO_MS) {
        estado = FALHOU;
        inicioEstado = agora;
        corEstado(BRILHO, 0, 0);
        Serial.println("falha ao conectar");
      } else if (agora - ultimoPisca >= PISCA_MS) {
        ultimoPisca = agora;
        piscaLigado = !piscaLigado;
        corEstado(piscaLigado ? BRILHO : 0, piscaLigado ? BRILHO : 0, 0);
      }
      break;

    case CONECTADO:
      ws.loop();

      // Sem Node-RED (servidor fora, IP, token ou certificado errado): roxo piscando.
      if (!wsConectado && agora - ultimoPisca >= PISCA_MS) {
        ultimoPisca = agora;
        piscaLigado = !piscaLigado;
        corEstado(piscaLigado ? BRILHO : 0, 0, piscaLigado ? BRILHO : 0);
      }

      // Envia a posição; na demonstração o ônibus anda um ponto a cada envio e para no fim do trecho.
      if (wsConectado && agora - ultimaPosicao >= INTERVALO_POSICAO_MS) {
        ultimaPosicao = agora;
        if (MODO_DEMO) {
          injetarPontoDemo();
          enviar("posicao");
        } else {
          // Diagnóstico do GPS para o Node-RED: caracteres recebidos do módulo e satélites.
          char diag[96];
          snprintf(diag, sizeof(diag), ",\"gps\":{\"car\":%lu,\"nmea\":%lu,\"sat\":%u,\"rx\":%u,\"baud\":%lu}",
                   gps.charsProcessed(), gps.passedChecksum(), gps.satellites.isValid() ? gps.satellites.value() : 0, gpsRx(),
                   (unsigned long)gpsBaud());
          enviar("posicao", diag);
        }
        corConectado();  // verde ou ciano, conforme o GPS
        if (MODO_DEMO) {
          if (pontoSim % 5 == 0) {
            Serial.printf("[demo] ponto %d/%d: %.6f, %.6f (lido de volta do TinyGPSPlus)\n", pontoSim,
                          TOTAL_PONTOS, gps.location.lat(), gps.location.lng());
          }
          if (pontoSim < TOTAL_PONTOS - 1) pontoSim++;
        }
      }

      if (WiFi.status() == WL_CONNECTED) {
        quedaDesde = 0;
      } else if (quedaDesde == 0) {
        quedaDesde = agora;
      } else if (agora - quedaDesde >= TOLERANCIA_QUEDA_MS) {
        Serial.println("conexao perdida");
        quedaDesde = 0;
        wsConectado = false;
        iniciarConexao();
      }
      break;

    case FALHOU:
      if (agora - inicioEstado >= ESPERA_RETRY_MS) {
        iniciarConexao();
      }
      break;
  }
}
