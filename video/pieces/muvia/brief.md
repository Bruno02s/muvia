# Muvia: o ônibus sabe que você está na parada

- **Formato:** 16:9, 1920x1080, 24 fps, cerca de 60 s. Papel recortado (cut-paper).
- **História:** F4 missão com ajudante (ela quer pegar o ônibus; o Muvia ajuda), no ritmo da narração.
- **Roteiro aprovado:** `video/roteiro.md`, com 8 trechos e 9 cenas.
- **Narração:**
  - O narrador é Achird; o celular é Vindemiatrix, filtrada como alto-falante.
  - As vozes vêm do Gemini TTS e cada fala é conferida com o faster-whisper antes de entrar no vídeo.
  - O vídeo não tem legendas.

## Regras de imagem
- Toda tela de celular mostrada é uma tela real do app, capturada da versão web por `ferramentas/telas.mjs`. O resto é desenho.
- O amarelo #ffd60a aparece só no que é do Muvia: as telas, o sinal do pedido, o servidor, a placa, o "BIIIP" e o logo.
- O ônibus tem quase o dobro da altura da passageira, e a porta é mais alta que ela.

## Som
- **Ruas:** ruído grave da cidade, com ônibus passando de um lado para o outro e o motor se aproximando no trajeto.
- **App:** um toque curto em cada escolha.
- **Tecnologia:** bipes seguindo o sinal.
- **Celular:** um bipe antes de cada aviso.
- **Silêncio:** do fim de "100 metros" até o apito, só um zumbido baixo.
- **O apito da placa:** três bipes de buzzer a 2,7 kHz com um grave por baixo. É o som mais forte do vídeo e cai na pausa antes de "A quarenta metros…".
- **Depois do apito:** o acorde de Ré maior se abre, a porta pneumática soa no embarque e o motivo Fá#–Lá–Ré acompanha o logo.

## Afirmações
Não há fatos externos. Tudo descreve o próprio Muvia:
- o app, o servidor Node-RED com as linhas e paradas de Fortaleza;
- a placa ESP32-S3 com GPS e buzzer;
- os avisos a cada 500 m e depois a 200, 100 e 40 m.

As regras vêm de `muvia_mobile/src/texto.ts` e `docs/funcionamento.md`.
