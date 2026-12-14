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

## Articulações e apoio

Use o [exemplo completo](../assets/articulacoes.json) e o [desenho de teste](../assets/articulacoes.svg). O editor usa coordenadas do palco de 640 × 430 antes da pose. Para um SVG com `viewBox="0 0 320 320"`, some 160 a X e 55 a Y. Em qualquer outro viewBox, centralize o desenho em (320, 215) e multiplique pelo fator 320 dividido pelo maior lado. O ponto de uma peça é especificado no desenho neutro, mesmo quando ela se move.

### Como escolher os vínculos

- Para uma mão livre, `parent` acompanha o braço. O modo `autoRig` reconhece nomes de duas palavras, como “Braço E”, “Antebraço E”, “Mão E”, “Perna direita”, “Canela direita”, “Pé direito”, “Left hand” ou “Shoe R”. Nomes sem lado, duplicações e nomes desconhecidos precisam de revisão. Confira os pais em `--inspect`, que mostra a importação e as sugestões antes das substituições de `rig`.
- Para uma pegada ou um passo, o braço ou a perna recebe `span`. Seu pivô `px, py` define a raiz no pai. O campo `end` é a ponta do segmento no desenho de repouso. `to` identifica o punho ou tornozelo de destino. `point` opcional indica qual ponto do destino usar, com o pivô como padrão. O destino pode acompanhar o tronco ou ficar livre no palco. Um destino que descende do próprio segmento criaria um ciclo e é rejeitado.
- O motor gira uma peça e ajusta o comprimento no eixo entre as pontas, mantendo a largura no espaço do pai. Anime o alvo para mover o segmento. A posição, o ângulo, a escala e a mola gravados no segmento são substituídos. A visibilidade continua na trilha. O campo opcional `range: [mínimo, máximo]` verifica o comprimento em pixels no palco. O motor informa excessos sem cortar o movimento. Para um cotovelo com dobra desenhada, use duas peças e anime o ponto intermediário.
- Em uma coreografia, `pins` mantém um ponto de `part` em `at`. Se existir `target`, as coordenadas de `at` acompanham essa camada, inclusive sob rotação e escala. Sem `target`, ficam imóveis no palco. `point` usa o pivô de `part` quando omitido. Com um ponto, anime a rotação do punho ou da sola separadamente. Use `axis` quando precisar guiar o giro pelo objeto.
- `start` e `end` dão o intervalo fechado normalizado, por padrão 0 e 1. `fade` é o tempo de aproximação antes e de saída depois do contato, também em fração da cena, por padrão 0. Separe os intervalos do mesmo ponto, inclusive as transições. Fixe o alvo em vez do segmento. Mantenha o grafo inteiro da cena sem ciclos.
- `checks` mede a mesma distância sem mover a peça. Em ambos os tipos, `tolerance` usa 0,5 px por padrão. Uma peça oculta durante o contato conta como falha. As duas pontas de cada segmento têm tolerância de 0,25 px. Cada ponto tem dois números finitos.

### Mãos e pegadas

Veja a [ficha completa](../assets/pegada.json) e o [SVG com camadas](../assets/pegada.svg). A mão do exemplo segura um cartão. A ordem de pintura é punho, dedos de trás, cartão e polegar. Os nomes indicam as camadas na ficha. O JSON do projeto usa os IDs `part0`, `part1` e assim por diante.

Declare `hands` na raiz. Cada mão possui um `wrist`, uma contagem `count` e uma lista `digits` com uma entrada por dedo. Conte as divisões que o desenho realmente tem, incluindo o polegar. Cada entrada contém uma ou mais camadas alternativas para aquele dedo, descendentes do mesmo punho. Uma camada pode pertencer a apenas uma entrada. A oclusão acontece pela ordem das camadas. Mantenha o dedo ativo mesmo atrás do objeto.

```json
{"hands":[{"wrist":"Punho","count":4,"digits":[["Externo"],["Médio"],["Indicador"],["Polegar"]]}]}
```

No `rig`, `basis` é a inclinação da peça na arte, em graus de −360 a 360, padrão zero. Por exemplo, se um dedo aponta para a direita e o seu modelo aponta para cima, use `"basis":90` e anime `sy` para recolhê-lo ao longo do dedo. O pivô deve ficar na base da falange. Em poses que exigem dobras grandes, separe os segmentos e mantenha apenas a raiz do dedo em `digits`.

No item de `pins` da cena, `axis` define um segundo par de pontos. O primeiro par fixa a posição. O segundo orienta o giro e ajusta a escala uniformemente no espaço do pai. Use vetores de comprimentos semelhantes e distantes entre si o bastante para evitar ampliações exageradas. Todos os pontos usam o desenho neutro em coordenadas do palco. `fade` suaviza a entrada e a saída. Uma regra em `checks` apenas mede.

```json
{
  "part":"Punho","target":"Cartão","point":[304,219],"at":[304,219],
  "axis":{"point":[304,195],"at":[304,195]},
  "grip":{"back":"Médio","front":"Polegar","minPixels":40},
  "start":0.26,"end":0.74,"fade":0.08
}
```

A regra opcional `grip` requer dois dedos distintos do punho declarado em `part`. A ordem deve ser `back`, `target`, `front`. O teste renderiza separadamente cada uma das três camadas no palco de 640 × 430. Conta a interseção de cada dedo com o objeto, usando alfa de pelo menos 128/255. Cada interseção deve ter pelo menos `minPixels` pixels, por padrão 4. Use a camada que contém a superfície de contato, sem sombras e enfeites. Teste uma mão de cada vez em um objeto compartilhado. Para um gesto sem oposição, como apontar ou tocar uma tela, basta verificar o ponto de contato com `checks`.

Em `contatos.json`, cada item de `cenas[].maos` mede uma camada ativa por dedo quando o punho está visível. Considera opacidade acima de 1% na grade de quadros, nas chaves das mãos e nos intervalos médios entre elas. A seção `pegadas` traz os mínimos de sobreposição durante os intervalos de contato, incluindo as duas pontas. O modo estrito falha diante de um dedo duplicado ou ausente, um contato fora da tolerância ou uma pegada abaixo do mínimo. A auditoria não infere o número de dedos num bitmap, não interpreta traços dentro de uma camada e não comprova a pressão física. Confira o desenho ampliado e a animação em velocidade baixa.

### Teste de silhueta

Na raiz da ficha, liste em `connected` pelo menos duas camadas distintas que formam uma silhueta contínua. Inclua todas as peças que fecham a ligação entre as partes. Um antebraço ausente da lista pode criar uma separação artificial. Não inclua objetos que poderiam esconder um vão. Se uma luva flutua de propósito, use apenas pontos de verificação nos períodos de contato.

`contatos.json` traz medidas por cena, o maior erro e a primeira falha. A verificação usa a taxa de `--fps`, inclui o fim de cada cena e mede também os instantes exatos de entrada e saída de cada contato. Os quadros são contados a partir de zero na cena. O teste visual renderiza a seleção em fundo transparente, conta regiões conectadas pelos oito vizinhos, considera alfa a partir de 64/255 e ignora regiões com menos de 16 pixels. Espera uma região. Confira manualmente a anatomia, sobreposições e dedos mesmo quando as medidas passam. O teste não detecta uma mão ausente se o restante continuar unido, por isso combine-o com os vínculos e medidas de visibilidade.

`--strict-contacts` encerra com erro se não houver nenhuma medição ou se houver falhas. O relatório permanece na pasta de saída. Rode de novo em outra pasta ou use `--force` somente em uma tomada descartável. A amostragem de SVG animado passa a 60 Hz nas cenas com pontos fixos ou segmentos articulados.

## Reação ao produto

`machine.initial` identifica o estado inicial. Cada estado em `machine.states` tem um mapa `on` de sinal para destino. `event` reproduz o nome exato de um evento ao entrar. O campo opcional `after` envia a outro estado no fim. Sem `after` o estado persiste até um sinal. No player, teste `window.mascote.sinal("consultar")`, depois `window.mascote.sinal("sucesso")`. Sinais inválidos retornam false. `estadoAtual()` consulta o estado e `reiniciarEstados()` retoma o inicial. Comandos diretos de reprodução, toque e evento saem da máquina. A sequência linear vale para vídeos e SVG.

## Saídas e verificação

`player.html` inclui a animação transparente e sua API. `estudio.html` abre a edição. `projeto.json` permite reimportar. `animacao.svg` tem CSS animado e limite de 180 s por sequência. Divida cenas maiores. `poses-*.jpg` e `revisao.json` cobrem sete instantes por cena. Bordas consideram pixels com alfa acima de 12/255. Revise também os demais instantes quando houver movimentos rápidos.

`--scale` aceita 1, 2 e 3 para vídeos e Lottie. `--fps` aceita 12, 24, 25, 30 e 60. O WebM usa VP9 com alfa, dependente do reprodutor. MP4 usa H.264 com fundo claro. Lottie usa uma camada de imagem por quadro, com os PNGs no próprio JSON. Para preservar curvas editáveis, guarde sempre o JSON do Estúdio. Para arquivos menores, priorize SVG e HTML.

## Revisão de movimento

O modo `"authored":true` cria uma cena com trilhas explícitas, sem modelo, marcador automático, giro, movimento de olhar ou efeito sugerido. Requer `tracks`, aceita `markers`, `pins`, `checks`, `motion`, `mood` e `look`. Não combine com `action`, `template`, `movement` ou `prop`. Os vínculos e canais faciais configurados no projeto continuam ativos. Para Lume e Pipa use as chaves de `axes` exibidas por `--inspect`. Para um projeto em camadas use os nomes exatos ou IDs.

`--review-motion` acrescenta `movimento.json` e folhas `detalhes-*.jpg`. O executor divide cada cena em `ceil(duração × fps / velocidade)` intervalos e inclui os dois extremos. Cada linha mostra o instante central e dois passos de cada lado, limitados à cena. Há linhas para marcadores, limites de contatos, maior mudança e primeiro problema de enquadramento.

- `bordas` e `vazios` usam o canal alfa acima de 12. Os números dos quadros começam em zero. Uma saída proposital também aparece.
- `maior_mudanca`, `retorno_px` e `emenda_px` contam pixels com diferença acima de 12 em algum canal RGB sobre fundo claro. Medem, respectivamente, um par consecutivo, início contra fim e fim contra início da próxima cena. A última emenda só existe em sequências repetidas. São pistas para inspeção. Um corte deliberado pode ter muitos pixels diferentes.
- A comparação de 13 miniaturas identifica cópias visuais exatas em tempo normalizado. Animações parecidas ainda pedem julgamento. Esta análise mede o palco renderizado. Verifique a composição HTML e os arquivos finais à parte.

O arquivo `componente.js` acompanha cada exportação da skill. O [roteiro de integração](direcao.md) mostra como controlar o tempo e obter posições na página.

## Coleções e identidade

```sh
python scripts/animar.py assets/objetos.json --out teste --split-scenes --media svg webp mp4 --size 512x512 --fit content --margin 16 --fps 30 --gallery
python scripts/animar.py teste/retomada.json --out recorte --scenes Selfie Folhear --split-scenes --media webp --ratio 1:1 --fit cover --strict-frame
```

- Sem as opções de lote, o fluxo usual exporta a sequência inteira. `--scenes` seleciona nomes exatos ou posições a partir de 1, em ordem. `--split-scenes` mantém o índice original no nome, inclusive se dois títulos produzirem o mesmo nome simplificado. A seleção filtra a sequência. O projeto ainda guarda os gestos e eventos editáveis. Confira-os antes de compartilhar.
- Escolha `--media svg webp mp4 webm lottie` ou um subconjunto. O lote separado usa SVG por padrão. Sem separação, a saída inclui o SVG da sequência. SVG e WebP preservam transparência. O MP4 recebe o fundo #f3f2fc. A duração raster é arredondada ao quadro mais próximo. WebP usa tempos em milissegundos e pode combinar quadros iguais. O codificador WebP mantém a cena na memória, então prefira separar cenas para lotes grandes.
- Use `--size LxA` ou `--ratio L:A` com a largura de `--scale`. O limite é 4096 px por lado. MP4 e WebM precisam de medidas pares. `--fit stage` preserva o palco, `content` enquadra a união dos pixels visíveis e `cover` preenche a área útil com recorte central. `--margin` usa pixels da saída. Uma cena usa um único enquadramento, sem zoom entre quadros.
- O manifesto relaciona arquivos, duração, FPS raster, grupo, dimensões, janela final e alertas por lado, quadro e instante. A revisão mede o canal alfa com área extra fora do palco, incluindo efeitos e adereços, e projeta os limites no recorte de saída. Inclui poses de contato, marcadores, extremos e os instantes de amostragem. O limite de resolução da medição é 2048 px por lado. Examine à parte traços muito finos, movimentos entre amostras e a reprodução final. `--strict-frame` falha ao invadir a margem, conclui as outras cenas e registra as falhas antes de sair com erro.
- `--gallery` separa as cenas e gera `galeria.html`. Declare `group` por cena. Mantenha os arquivos ao lado do HTML para os downloads. Sem rede, um único player controla a prévia. Use Tab, as setas, o seletor de velocidade e a barra de tempo. Com movimento reduzido, a troca mostra uma pose até você pedir a reprodução.

### Identidade e ação

Passe `--review-direction --approved /caminho/neutra.png` com a referência aprovada em PNG, WebP ou JPEG. Sem referência, a folha registra a ausência. Declare em `direction.size` a largura e a altura de uso em pixels, por padrão `[140,80]`. Registre em `direction` a anatomia, expressões, acessórios e contatos aprovados. A retomada preserva essas notas fora do player. Para repetir a comparação indique novamente a referência local.

A folha `identidade.png` mostra a pose neutra nos dois tamanhos e fundos. As folhas `contato-*.jpg` incluem a aproximação, o intervalo de apoio e a saída. Se a cena começa ou termina em contato, o relatório sinaliza o limite. Sem vínculos, os marcadores servem de referência. `direcao.json` sugere pares semelhantes comparando 13 miniaturas sem o canal de efeitos. Partículas desenhadas como camadas continuam na imagem. Cabe a quem revisa verificar identidade, clareza, diferenças intencionais e anatomia.

Documente cada evento pelo nome, como em [objetos.json](../assets/objetos.json).

```json
{"direction":{"events":{"Marcar alternativa":{"gatilho":"Selecionar B","espera":"Aguardar correção","resultado":"Marcar B sem indicar acerto","interrupcao":"Remover a marca ao trocar de opção"}}}}
```

### Acessórios e conteúdo

Use `accessories` em SVGs em camadas. Cada item aceita `kind` (`celular`, `livro` ou `lapis`), `id` exclusivo, posição `at`, `angle` em graus, `scale`, `mirror` e `hidden`. O campo `align` posiciona uma pegada na coordenada indicada. Escolha o ponto real da nadadeira ou da palma. Uma mão sem dedos pode usar um só ponto. As peças entram acima das existentes, respeitando o limite total de 128 camadas. A arte e os pivôs ficam editáveis no projeto salvo. Para mudar a ordem, ajuste também as referências de camadas.

Exemplo de item `{"kind":"celular","id":"meu","at":[400,181],"align":"pega","scale":0.86}`. Use `{"part":"Mão direita","contact":"meu.pega"}` em `pins` ou `checks`. Veja os pontos com `--inspect`. Prenda as duas mãos nas pegadas do livro, anime `livro.folha` pela lombada e use `lapis.ponta` como alvo para conferir o traço. Os desenhos originais de [acessorios.json](../assets/acessorios.json) são disponibilizados sob [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

Declare `slots` por nome de camada como em `objetos.json`. Use um identificador estável e a caixa no palco de 640 × 430. Troque o conteúdo com `ator.slot('placar','9/10')` e restaure com `null`. Use `ator.assinar('marcador', callback)` para reagir ao instante do gesto. Guarde a função devolvida para retirar a assinatura. O [exemplo de alvo](../assets/alvo.html) usa o componente dessa ficha.
