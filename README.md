<h1 align="center">Estúdio de Mascotes</h1>

<p align="center">
  <strong>Transforme eventos do seu app em gestos do personagem.</strong><br>
  Anime em camadas no editor offline, controle as reações com JavaScript<br>
  ou trabalhe com um agente usando a skill <code>animar-mascote</code>.
</p>

<p align="center">
  <a href="https://github.com/lucazolvr/animationengine/archive/refs/heads/main.zip"><strong>↓ Baixar o Estúdio</strong></a> &nbsp; · &nbsp;
  <a href="#instale-com-npx">Instalar a skill</a> &nbsp; · &nbsp;
  <a href="#use-no-seu-app">Integrar ao app</a> &nbsp; · &nbsp;
  <a href="MOTOR.md">API</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/trio.jpg">
    <img src="docs/trio.webp" width="1152" alt="Lume confirma um horário no calendário, Pipa entrega uma carta e Pingo abre uma flor.">
  </picture>
</p>

## Experimente no navegador

Extraia o ZIP e abra **`galeria.html`**. Escolha um gesto, mude a velocidade para **0,25×** e toque no personagem para repetir. A galeria e o editor funcionam offline, sem instalar dependências.

| Personagem | Experimente | SVG animado |
| --- | --- | --- |
| **Lume** | Alterne entre **Confirmar** e **Conflito** e observe a marca no calendário. | [Lume](exemplos/lume-animado.svg) |
| **Pipa** | Compare o caminho da carta em **Entregar** e **Devolver**. | [Pipa](exemplos/pipa-animado.svg) |
| **Pingo** | Passe de **Regar** para **Florescer** e observe o movimento das folhas. | [Pingo](exemplos/pingo-animado.svg) |

**Para editar**, abra `estudio.html`. Selecione o Lume e, em **Testar eventos**, clique em **Consultar agenda**. Enquanto ele procura um horário, escolha **Reserva feita** ou **Horário ocupado**. Repita a consulta para comparar os dois finais.

> [!TIP]
> Salve em **Exportar → Salvar projeto editável** antes de fechar a aba. Para continuar em outro dia, use **Abrir projeto** e selecione o JSON.

## Anime com um agente

### Instale com npx

Você precisa de **Node.js 18+**, **Git**, **Python 3.10+** com `venv` e `pip` e acesso à internet. Abra o terminal no computador onde usa o Codex e execute o comando abaixo.

```sh
npx github:lucazolvr/animationengine
```

Ao ver **Skill verificada**, abra uma **nova sessão do Codex**, anexe a arte e experimente este pedido.

> Use $animar-mascote com o SVG anexo. Meu personagem é um marcador de página. Faça a ponta procurar a última linha lida, esperar a sincronização e comemorar uma meta. Mantenha a base presa ao livro. Mostre as poses e teste o gesto em tela pequena. Entregue um player transparente, o projeto editável e os arquivos de retomada.

<details>
<summary><strong>Onde a skill fica instalada e como atualizar</strong></summary>

O instalador copia a skill e o editor para `~/.agents/skills/animar-mascote`. Cria um ambiente Python isolado, instala Playwright e Pillow e procura Chromium e FFmpeg compatíveis. Se necessário, baixa esses componentes. No Linux, o Chromium pode precisar de bibliotecas do sistema.

- **Só neste projeto** — rode `npx github:lucazolvr/animationengine --project` na raiz do projeto de destino. O próprio repositório do Estúdio já inclui a skill.
- **Verificar** — repita o comando de instalação. O teste renderiza três cenas do Pingo em uma pasta temporária.
- **Atualizar** — se o instalador detectar mudanças, mova a instalação antiga para um backup fora da pasta de skills e execute o comando novamente.
- **Remover** — mova a pasta da skill para fora de `.agents/skills`. O cache de navegadores do Playwright fica disponível para outros projetos.

</details>

### Continue em outra conversa

A instalação pelo npx fica no computador onde o comando rodou. **O npx não instala a skill no ChatGPT web.** Se o ambiente já tiver acesso ao repositório, indique o caminho do [SKILL.md](.agents/skills/animar-mascote/SKILL.md). Para levar a skill a outro ambiente, gere um ZIP na raiz do repositório com Python 3.10+.

```sh
python .agents/skills/animar-mascote/scripts/empacotar.py .qa/animar-mascote.zip
```

Anexe o ZIP da skill e um segundo ZIP com os arquivos do personagem. Para renderizar, o agente precisa executar código e ter acesso às [dependências](.agents/skills/animar-mascote/requirements.txt) e ao Chromium.

| Arquivo | O que preserva |
| --- | --- |
| `projeto.json` | Arte, camadas, articulações e movimentos da versão aprovada. |
| `retomada.json` | Notas de direção e caminho do projeto. Mantenha os dois JSONs na mesma pasta. |
| HTML, CSS e JavaScript da interação | Botões, objetos e eventos da página que participam do gesto. |
| Uma prévia aprovada | Referência para comparar a expressão, o contato e o ritmo. |

> Leia `animar-mascote/SKILL.md` e `references/direcao.md` no ZIP. Reproduza primeiro a cena de `retomada.json`. Compare a pose inicial e o contato mais difícil com a prévia aprovada. Depois crie uma variação, teste na interface e revise a 60 fps. Preserve os arquivos originais.

## Por dentro de uma cena

Na **Primeira rega**, o Pingo acompanha as gotas com os olhos. A folha cede, o vaso se comprime e a flor se abre. O **+1** pertence à página e acompanha a flor mesmo quando o tamanho da tela muda.

![Quatro poses do Pingo em 2,4 segundos. Olhar aos 0,36 s, contato a 1,01 s, flor aberta a 1,42 s e repouso a 2,26 s.](docs/primeira-rega.svg)

Na versão **2.1**, a [ficha da cena](.agents/skills/animar-mascote/assets/direcao.json) usa `authored: true` para reproduzir as trilhas desenhadas por camada. A [página de exemplo](.agents/skills/animar-mascote/assets/interacao.html) usa `pose()` para selecionar o instante e `ponto('Flor')` para posicionar o indicador. [Veja a integração com a interface](MOTOR.md#coordenar-um-gesto-com-a-interface).

### Experimente uma interação do início ao fim

Na raiz do repositório, com Python 3.10+ e um ambiente virtual ativo, execute os comandos abaixo no Bash ou PowerShell. Se já tiver Chromium, defina `CHROMIUM` com o caminho do executável e pule a instalação do navegador.

```sh
python -m pip install -r requirements-test.txt
python -m playwright install chromium
python .agents/skills/animar-mascote/scripts/animar.py .agents/skills/animar-mascote/assets/direcao.json --out .qa/rega --fps 60 --review-motion
cp .agents/skills/animar-mascote/assets/interacao.html .qa/rega/
```

Abra **`.qa/rega/interacao.html`** e clique em **Regar agora**. A pasta também contém o player, o componente JavaScript e o Estúdio com o projeto carregado.

- **Confira o movimento** em `detalhes-01-01.jpg`. Cada linha mostra um instante da ação com dois quadros de cada lado.
- **Investigue possíveis falhas** em `movimento.json`. O [relatório](.agents/skills/animar-mascote/references/ficha.md#revisão-de-movimento) aponta recortes, quadros vazios e diferenças entre poses. Confira o ritmo e a expressão no player.
- **Reabra a cena aprovada** usando o arquivo de retomada como entrada. Escolha uma pasta vazia a cada execução para preservar as versões anteriores.

```sh
python .agents/skills/animar-mascote/scripts/animar.py .qa/rega/retomada.json --out .qa/revisao
```

<details>
<summary><strong>Testar mãos, pés e objetos a 60 quadros por segundo</strong></summary>

O [exemplo de apoio](.agents/skills/animar-mascote/assets/articulacoes.json) mede as articulações e o contato com o chão. No [exemplo de pegada](.agents/skills/animar-mascote/assets/pegada.json), três dedos ficam atrás do cartão e o polegar passa à frente.

```sh
python .agents/skills/animar-mascote/scripts/animar.py .agents/skills/animar-mascote/assets/articulacoes.json --out .qa/apoio --fps 60 --strict-contacts
python .agents/skills/animar-mascote/scripts/animar.py .agents/skills/animar-mascote/assets/pegada.json --out .qa/pegada --fps 60 --strict-contacts
```

Abra `contatos.json` em cada pasta de saída. As verificações cobrem os pontos e as peças indicados na ficha. Confira também a silhueta, o instante em que a mão toca o objeto e a volta ao repouso no player.

[Articulações e apoio](.agents/skills/animar-mascote/references/ficha.md#articulações-e-apoio) · [Mãos e pegadas](.agents/skills/animar-mascote/references/ficha.md#mãos-e-pegadas)

</details>

<details>
<summary><strong>Exportar vídeo, WebM transparente ou Lottie</strong></summary>

Acrescente uma das opções ao comando de geração. Use outra pasta em `--out` para manter as saídas anteriores.

| Opção | Resultado |
| --- | --- |
| `--media mp4 webm --fps 60` | MP4 com fundo claro e WebM com transparência em players compatíveis. Requer FFmpeg com H.264 e VP9. |
| `--media lottie --fps 24` | Lottie com um PNG embutido por quadro. O arquivo pode ficar grande. Guarde o JSON do Estúdio para editar as camadas. |

[Formatos e limites](.agents/skills/animar-mascote/references/ficha.md#saídas-e-verificação)

</details>

## Use no seu app

| Quero… | Formato | Como usar |
| --- | --- | --- |
| Continuar editando | **JSON** | Abra o projeto no Estúdio ou passe o objeto ao motor. |
| Reagir ao toque e a eventos | **HTML interativo** | Use o player transparente e a API `window.mascote`. |
| Exibir uma cena pronta | **SVG animado** | Use uma tag `<img>`. Cada exportação admite até três minutos de animação. |

### Uma animação em uma linha

```html
<img src="./exemplos/pingo-animado.svg" width="280" alt="Pingo recebe água e floresce">
```

### Uma reação controlada por JavaScript

Salve este exemplo como `demo.html` ao lado de `motor-mascotes.js` e abra o arquivo. O botão simula uma meta atingida. A biblioteca já inclui os três personagens.

```html
<!doctype html>
<html lang="pt-BR">
<meta charset="utf-8">
<title>Jardim do Pingo</title>
<div id="jardim" style="max-width: 360px"></div>
<button id="meta">Simular meta atingida</button>
<p id="estado" role="status"></p>

<script src="./motor-mascotes.js"></script>
<script>
  const pingo = MotorMascotes.montar(document.getElementById('jardim'), 'pingo')

  document.getElementById('meta').onclick = () => {
    pingo.evento('Meta atingida')
    document.getElementById('estado').textContent = 'Meta de rega atingida!'
  }
</script>
</html>
```

Em produção, dispare o evento quando o aplicativo confirmar o resultado. Mantenha o texto de status visível. Se a pessoa preferir movimento reduzido, o motor exibe uma pose estática.

Para experimentar uma espera com dois finais, abra `exemplos/agenda.html`. O [guia da API](MOTOR.md#incorporar-o-lume) mostra como conectar o Lume a uma reserva real e ignorar respostas atrasadas.

## Anime seu próprio personagem

**Que detalhe do personagem pode mostrar o que aconteceu?** Para representar uma rega, faça o Pingo olhar para a gota, inclinar o caule e abrir a flor. Deixe as folhas terminarem o movimento por último.

1. **Prepare a arte.** Em **Importar mascote**, use um SVG com até 128 grupos nomeados no primeiro nível ou até 10 imagens PNG, WebP ou JPG alinhadas, do fundo para a frente. Uma imagem achatada se move como uma peça única. Veja [como o Pingo foi separado em camadas](estudio/pingo/pingo.svg).
2. **Ligue as partes.** Em **Configurar camadas → Hierarquia e física**, faça as folhas acompanharem o caule. Posicione o eixo de rotação na junção e use a mola para as folhas continuarem se movendo depois que o caule parar.
3. **Crie o gesto.** Em **Movimentos → Criar pelo contexto**, descreva um evento e escolha a peça que inicia a ação. As sugestões usam regras locais. Para ajustar o resultado, abra **Editar gesto selecionado → Curvas e comparação**.
4. **Teste a reação.** Use o lápis ao lado de **Testar eventos** para associar cada evento a um gesto e escolher a resposta ao toque.

Em **Movimentos**, escolha **Adicionar à sequência**. Ajuste a duração na aba **Sequência** e use **−1** e **+1** para conferir os quadros vizinhos.

<details>
<summary><strong>Como usar um vídeo de referência para acertar o ritmo</strong></summary>

Em **Criar gesto → Estudar um vídeo de referência**, selecione um trecho com uma ação e clique em **Analisar ritmo**. O gráfico mostra onde a imagem mais varia. Marque **Usar o ritmo ao gerar poses** e clique em **Gerar poses** para aproximar o movimento mais rápido desse instante.

Você escolhe quais partes se movem e revisa as poses. O vídeo fica no navegador e fora das exportações.

</details>

<details>
<summary><strong>Mais exemplos para explorar na pasta extraída</strong></summary>

| Arquivo | O que testar |
| --- | --- |
| `contexto.html` | Planeje uma reação e baixe o roteiro antes de abrir o editor. |
| `dist/lume.html` | Explore nove expressões, o olhar, o salto e o toque prolongado. |
| `exemplos/controle.html` | Mude o olhar da Pipa durante o voo da carta. Gesto, expressão, olhar, corpo e efeito têm controles independentes. |
| `estudio/pingo/projeto.json` | Abra o projeto no Estúdio para editar as poses da flor. |

[Planejamento de gestos](contexto/ADAPTAR.md) · [Guia do editor](LEIA-ME.md) · [Camadas e movimentos](MOTOR.md#camadas-e-movimentos)

</details>

## Exporte e confira uma coleção

Na raiz do projeto, com Python, Pillow, Playwright e Chromium instalados, execute

```sh
python .agents/skills/animar-mascote/scripts/animar.py .agents/skills/animar-mascote/assets/objetos.json --out teste --gallery --media svg webp --size 512x512 --fit content --margin 16 --review-direction
```

Abra `teste/galeria.html`. A busca, a troca de fundo e o controle do tempo funcionam offline. Mantenha os arquivos da pasta juntos para baixar os formatos listados no manifesto. Copie [alvo.html](.agents/skills/animar-mascote/assets/alvo.html) para essa pasta e abra-o para acompanhar um botão em movimento, tirar uma foto ilustrada e entregar um cartão.

Consulte [os formatos e a revisão](.agents/skills/animar-mascote/references/ficha.md#coleções-e-identidade) e [a integração por marcadores](MOTOR.md#marcadores-e-interrupções).

## Desenvolvimento

Edite os arquivos-fonte. O comando `python build.py` gera os HTMLs e a biblioteca JavaScript usando a biblioteca padrão do Python.

<details>
<summary><strong>Mapa do código e testes</strong></summary>

| Onde editar | Responsabilidade |
| --- | --- |
| [src/](src/) e [contexto/](contexto/) | Arte e interações do Lume, planejamento de cenas. |
| [editor.js](estudio/editor.js) e [painel.js](estudio/painel.js) | Interface, sequência, eventos e análise de ritmo. |
| [motor.js](estudio/motor.js) e [canais.js](estudio/canais.js) | Interpolação, expressão, corpo e efeitos. |
| [rig.js](estudio/rig.js) e [contatos.js](estudio/contatos.js) | Hierarquia, articulações e verificação de contatos. |
| [biblioteca.js](estudio/biblioteca.js) e [svg-export.js](estudio/svg-export.js) | Integração JavaScript e exportação SVG. |
| [scripts da skill](.agents/skills/animar-mascote/scripts/) | Geração, revisão e empacotamento. |

Para testar o instalador npx em uma pasta temporária, execute `python cli/testar.py`. Esse teste baixa dependências.

Com as dependências e o Chromium instalados, execute as suítes do motor na raiz do projeto. Para a suíte de lote, instale também FFmpeg e ffprobe. Defina `CHROMIUM` se usar um navegador do sistema.

```sh
python build.py
python testar.py
python estudio/testar.py
python estudio/testar_motor.py
python estudio/testar_galeria.py
python estudio/testar_v2.py
python estudio/testar_contatos.py
python estudio/testar_maos.py
python estudio/testar_direcao.py
python estudio/testar_interacoes.py
python estudio/testar_lote.py
```

</details>

---

<p align="center">
  <a href=".agents/skills/animar-mascote/references/direcao.md">Direção de cena</a> &nbsp;·&nbsp;
  <a href="LEIA-ME.md">Guia do editor</a> &nbsp;·&nbsp;
  <a href="MOTOR.md#estados-e-sinais">Estados e sinais</a> &nbsp;·&nbsp;
  <a href=".agents/skills/animar-mascote/references/ficha.md">Ficha da skill</a>
</p>
