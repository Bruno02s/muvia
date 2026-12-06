# LOG: vídeo do Muvia

## 2026-12-05: primeira versão (67 s)

### Correções do usuário no visual
- **Proporção:** o ônibus agora tem cerca do dobro da altura da passageira, e a rua fica atrás da calçada.
- **Cena do apito:** o motorista aparece dentro do ônibus, visto de trás, com volante, banco e barra.

### Vozes
- O plano gratuito do Gemini TTS (`gemini-3.8-flash-tts`) libera 10 pedidos por dia por projeto.
- Orientação de estilo no pedido às vezes era lida em voz alta (n1 e c40). Por isso o pedido agora leva só o texto.
- Cada fala passa pelo faster-whisper e só é aceita com nota de 0,8 ou mais e duração plausível.
- O `voice.mjs` da skill reconhece em inglês. Os tempos das palavras são refeitos em português com `ferramentas/palavras.py`: 133 de 140 ouvidas.

### Revisão (`tools/review.mjs`)

| Verificação | Resultado |
|---|---|
| Story arc | PASS, 4/4 |
| Narration | PASS, até 3,5 palavras/s |
| Dead beats | PASS, depois de aproximar a câmera do celular nas cenas 3 e 7 |
| Som mais forte | o apito em 46,0 s, com 1,3 s de silêncio antes |
| Loudness | −15 LUFS, pico −1,5 dBFS |

Resultados aceitos, sem correção:
- **Cortes fora da grade:** a peça segue a voz, não a grade de 120 BPM.
- **Textos cortados na borda:** são os letreiros dos ônibus entrando e saindo do quadro.

### Ponto mais fraco
- As falas n1 ("Qual deles") e n7 ("Ele para, e ela") foram transcritas de forma estranha. Falta ouvir.
