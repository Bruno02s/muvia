# Como o app funciona

## Caminho do passageiro

1. **Início:** "Procurar paradas perto de mim" (há também o local de demonstração, para testes).
2. **Escolha a parada:** todas até 1 km, 5 por vez. O botão diz o endereço e a distância.
3. **Escolha a linha:** todas as que passam na parada. Nas sem ônibus equipado, o app só avisa que o
   aviso ao motorista não está disponível.
4. **Acompanhando:** avisos sobre o ônibus até o motorista ser alertado.

## Avisos do ônibus

| Quando | Mensagem |
|---|---|
| Ao achar um ônibus a caminho | "Ônibus a 2,3 quilômetros." (distância real) |
| Depois, a cada 500 m, a 200 m e a 100 m | "Ônibus a menos de 500 metros." |
| A 50 m (alerta ao motorista) | "Ônibus a menos de 50 metros. Motorista avisado." |
| Sem ônibus a caminho | "Não há ônibus a caminho no momento. Aguarde a próxima partida do terminal." |
| Uma hora sem o ônibus chegar (o servidor encerra o pedido) | "Pedido encerrado após uma hora sem ônibus. Faça um novo pedido." |

- Entre um aviso e outro o app fica quieto. Ao entrar na tela, não anuncia nada antes de ter a
  informação.
- "Sem ônibus" só é dito na terceira consulta seguida (cerca de 4 s). A frase é fixa: o sistema não
  sabe o horário das partidas.
- Os 50 m são os mesmos de `ALERTA_DISTANCIA_M` no Node-RED; mudar os dois juntos (`src/texto.ts`).

## Acessibilidade

- Uma decisão por tela; o título recebe o foco do leitor de tela quando a tela muda.
- Sem TalkBack, toque falado: o primeiro toque diz o que é, o seguinte no mesmo botão confirma.
  Tocar num texto o lê.
- Com TalkBack, vale o gesto dele e o app não fala sozinho (o aviso é uma *live region*).
- Botões do mesmo tamanho e nada muda de lugar, para o dedo decorar as posições.
- Vibração no pedido, nos erros e, mais longa, no alerta ao motorista.
- Não há comando de voz (decisão do projeto).
