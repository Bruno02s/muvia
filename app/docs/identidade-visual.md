# Identidade visual do Muvia

Adotada em 05/12/2026. Prioridade: quem não enxerga ou enxerga pouco. A estética vem depois do
contraste e da posição fixa das coisas na tela.

## Cores

| Cor | Código | Uso |
|---|---|---|
| Amarelo | `#ffd60a` | Marca, faixa do logo, botão principal, detalhe do título |
| Preto | `#000000` | Fundo, logo, texto sobre amarelo |
| Branco | `#ffffff` | Texto sobre preto, contorno do botão secundário |

No código: `src/cores.ts`. Não usar outras cores.

## Logo

![Logo do Muvia](marca/previa-logo.png)

- "muvia" em minúsculas, desenhado a traço grosso e arredondado (não depende de fonte).
- O ponto do "i" é um anel: a parada no mapa.
- Sempre preto sobre amarelo.
- Ícone do app: só o "m" com o anel.
- Abertura do app (splash): o logo inteiro sobre o amarelo (`assets/splash-icon.png`, plugin
  `expo-splash-screen` no `app.json`). Só aparece no app instalado (build); o Expo Go mostra o
  próprio carregamento, com o ícone e o nome.

Originais em `marca/logo.svg` e `marca/icone.svg`. Depois de editar, rodar `scripts/marca.sh` para
gerar as imagens de `assets/`.

## Telas

- Fonte do sistema, em negrito. Título 30, aviso 22, botões 22.
- Tela inicial: faixa amarela com o logo no topo.
- Demais telas: título branco com barra amarela à esquerda.
- Título, aviso e botões têm altura fixa; texto longo diminui a fonte.

## Botões

Todos do mesmo tamanho, cantos arredondados.

| Botão | Normal | Selecionado (cores invertidas) |
|---|---|---|
| Principal | fundo amarelo, texto preto | fundo preto, contorno e texto amarelos |
| Secundário | fundo preto, contorno e texto brancos | fundo amarelo, contorno branco, texto preto |

## Tom dos textos

Curto, direto e formal. Sem termos internos do projeto e sem repetir o que o título já diz.
