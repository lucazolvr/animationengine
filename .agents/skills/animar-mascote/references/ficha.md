# Ficha do animador

O executor recebe um JSON UTF-8. O exemplo [Pingo](../assets/exemplo.json) exercita três cenas e seis ligações. Use [a agenda do Lume](../assets/estados.json) para conferir sinais externos.

## Entradas

- `source` é obrigatório. Aceita `pingo`, `lume`, `pipa`, um JSON do editor, um SVG, uma imagem ou um array de 1 a 10 caminhos PNG, WebP ou JPG de mesmas dimensões em ordem de pintura. Em SVG, use viewBox e até 128 grupos principais com aria-label único. Use formas, gradientes, máscaras e atributos de apresentação. Converta texto em curvas. Evite filtros, CSS, scripts e arquivos externos.
- Os campos `context`, `objects`, `skills`, `personality` descrevem o produto. A sugestão usa termos locais em português, priorizando o evento. O modelo de atuação escolhido é determinístico. Uma personalidade calma ou suave reduz a intensidade padrão. Para controlar a escolha, use `template`.
- `autoRig` sugere vínculos por nomes de camadas, como Corpo, Cabeça, Olhos e Boca. Funciona melhor com nomes únicos, inclusive em inglês. `rig` completa ou corrige essas relações. A chave é o nome exato ou o ID `part0`, `part1` etc. Use pai vazio para manter a peça no palco. Defina `gaze`, `mouth` e `follow` com nomes ou IDs, se aplicável.
- O palco mede 640 × 430. O SVG é centralizado num quadrado de 320 px. `px` e `py` são pivôs em pixels de palco. `hidden` oculta a camada em repouso. `spring` aceita `strength` (0–100), `frequency` (1–10 Hz) e `damping` (0,2–1). Comece com 45, 3.5 e 0.55. Essas ligações são para personagens importados em camadas e Pingo. Lume e Pipa têm articulações próprias.
- `loop` repete a sequência. `tap` é o índice do evento de toque, começando em zero. Use -1 para reiniciar. `startIdle` aguarda um evento. Velocidades aceitas em `speed` são 0.25, 0.5, 1, 1.5 e 2.

## Exemplo de gesto

Adapte os nomes ao resultado de `--inspect`. Esta ficha funciona com o Pingo.

```json
{
  "source": "pingo",
  "context": "Guia de jardinagem",
  "rig": {
    "Folha direita": {"parent":"Caule", "spring":{"strength":48}},
    "Flor": {"parent":"Caule"}
  },
  "scenes": [{
    "event": "Receber a primeira gota",
    "template": "cuidar",
    "target": "Caule",
    "prop": "Gotas",
    "duration": 2.8,
    "motion": {"body":"nod","fx":"water","at":44,"count":12},
    "markers": [{"t":0.44,"name":"Contato"}],
    "tracks": {
      "Flor": [
        {"t":0},
        {"t":0.37,"scale":95,"curve":[0.18,0.8,0.32,1.28]},
        {"t":0.58,"scale":113,"angle":-8},
        {"t":1}
      ]
    }
  }]
}
```

## Regras das cenas

Omitir `scenes` mantém o roteiro da fonte. Informar uma lista substitui a sequência e os eventos. Use até 256 eventos de nomes únicos. Cada entrada tem `event` e uma duração opcional de 0.4 a 60 s. Escolha um dos dois modos abaixo.

1. Reproduza um gesto registrado usando `action` com ID de `--inspect`. Pode ajustar `duration`, `mood`, `look` e `motion`. Para alterar a trajetória desse gesto, edite o projeto original.
2. Para criar coreografia, use `template` ou deixe o motor sugerir. Os modelos disponíveis são `explorar`, `entregar`, `cuidar`, `partir`, `confirmar`, `celebrar`, `corrigir`, `esperar` e `mostrar`. Selecione camada principal em `target` ou `animal` para o conjunto. Ajuste `movement`, `intensity` (0 a 2), `mirror`, `prop` e `propMovement`. A lista de movimentos aparece em `--inspect`. O motor usa as peças que existem na arte.

Em uma coreografia, `tracks` substitui trilhas específicas. Cada pose contém `t` crescente de 0 a 1, translação `x,y`, `angle` em graus, `scale`, `alpha`, `sx`, `sy` em porcentagem e `curve` opcional para o segmento seguinte. Ausências recebem os valores da pose neutra. Indique explicitamente `alpha:0` quando uma peça precisa se ocultar. Para uma curva Bézier, use quatro números com X entre 0 e 1 e Y entre -2 e 3. Um marcador sincroniza a revisão de trilhas, sem mover as peças sozinho.

- `motion.body` aceita auto, jump, nod, recoil, float e off.
- `motion.fx` aceita auto, off, confetti, shine, hearts, dust, powder, wind, fireworks e water.
- Configure `height` (6–48 px), `air` (12–40 quadros a 60 Hz), `at` (0 automático ou 1–78%), `amount` (10–100%), `count` (1–40), `direction` (-180–180°), `gravity` (-100–200), `velocity` (10–200%) e `lifetime` (15–300 centésimos de segundo, limitada pela cena).
- `mood` aceita free, curious, happy, thinking, sad, surprise, doubt e sleep. `look` aceita cursor, front, left, right, up e down.

## Reação ao produto

`machine.initial` identifica o estado inicial. Cada estado em `machine.states` tem um mapa `on` de sinal para destino. `event` reproduz o nome exato de um evento ao entrar. O campo opcional `after` envia a outro estado no fim. Sem `after` o estado persiste até um sinal. No player, teste `window.mascote.sinal("consultar")`, depois `window.mascote.sinal("sucesso")`. Sinais inválidos retornam false. `estadoAtual()` consulta o estado e `reiniciarEstados()` retoma o inicial. Comandos diretos de reprodução, toque e evento saem da máquina. A sequência linear vale para vídeos e SVG.

## Saídas e verificação

`player.html` inclui a animação transparente e sua API. `estudio.html` abre a edição. `projeto.json` permite reimportar. `animacao.svg` tem CSS animado e limite de 180 s por sequência. Divida cenas maiores. `poses-*.jpg` e `revisao.json` cobrem sete instantes por cena. Bordas consideram pixels com alfa acima de 12/255. Revise também os demais instantes quando houver movimentos rápidos.

`--scale` aceita 1, 2 e 3 para vídeos e Lottie. `--fps` aceita 12, 24, 25, 30 e 60. O WebM usa VP9 com alfa, dependente do reprodutor. MP4 usa H.264 com fundo claro. Lottie usa uma camada de imagem por quadro, com os PNGs no próprio JSON. Para preservar curvas editáveis, guarde sempre o JSON do Estúdio. Para arquivos menores, priorize SVG e HTML.
