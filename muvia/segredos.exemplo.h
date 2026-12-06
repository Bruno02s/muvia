// Modelo do segredos.h: copie para segredos.h e preencha com os dados reais.
#pragma once

const char *WIFI_SSID = "nome-da-rede";
const char *WIFI_SENHA = "senha-da-rede";

// IP do PC onde o Node-RED roda, na mesma rede da placa.
const char *SERVIDOR_IP = "192.168.0.10";
const uint16_t SERVIDOR_PORTA = 1880;
const char *SERVIDOR_CAMINHO = "/ws/bus";

// Copie o valor de MUVIA_WS_TOKEN do .env (criado por scripts/certs.sh).
const char *WS_TOKEN = "token-do-env";
