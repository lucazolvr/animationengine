<h1 align="center">Estúdio de Mascotes</h1>

<p align="center">
  Crie animações em camadas e faça seu mascote reagir ao que acontece no seu app.<br>
  <strong>Editor offline · Motor JS · Skill para agentes</strong>
</p>

<p align="center">
  <a href="https://github.com/lucazolvr/animationengine/archive/refs/heads/main.zip"><strong>↓ Baixar ZIP</strong></a> &nbsp;·&nbsp;
  <a href="LEIA-ME.md">Guia</a> &nbsp;·&nbsp;
  <a href="MOTOR.md">API</a> &nbsp;·&nbsp;
  <a href="#instale-com-npx">Skill</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/trio.jpg">
    <img src="docs/trio.webp" width="1152" alt="Lume confirma um horário no calendário, Pipa entrega uma carta e Pingo abre uma flor.">
  </picture>
</p>

## Experimente no navegador

Extraia o ZIP e abra **`galeria.html`** no navegador. Escolha um gesto, reduza a velocidade para **0,25×** e toque no personagem para rever a ação. A galeria e o editor funcionam offline, sem instalação.

| Mascote | Experimente na galeria | Arquivo |
| :--- | :--- | :--- |
| **Lume** | Alterne entre **Confirmar** e **Conflito**. Observe o calendário. | [SVG](exemplos/lume-animado.svg) |
| **Pipa** | Compare o caminho da carta em **Entregar** e **Devolver**. | [SVG](exemplos/pipa-animado.svg) |
| **Pingo** | Toque em **Regar** e depois em **Florescer**. Acompanhe as folhas. | [SVG](exemplos/pingo-animado.svg) |

### Do evento à reação

Abra **`estudio.html`**, selecione **Lume** e procure **Testar eventos**.

1. Clique em **Consultar agenda**. O Lume continua procurando um horário enquanto espera a resposta.
2. Clique em **Reserva feita**. O pincel desenha a confirmação no calendário.
3. Repita a consulta e escolha **Horário ocupado**. A mesma espera ganha outro desfecho.

Para criar uma sequência, escolha um gesto em **Movimentos**, ajuste a expressão e o olhar e clique em **Adicionar à sequência**. Em **Sequência**, ajuste a duração da cena e use **−1** e **+1** para conferir o movimento quadro a quadro.

> [!IMPORTANT]
> Antes de fechar a aba, use **Exportar → Salvar projeto editável**. O editor mantém as alterações na memória da aba. Para continuar depois, escolha **Abrir projeto** e selecione o JSON salvo.

## Anime seu próprio personagem

**Que detalhe do personagem pode mostrar o que aconteceu?** Para representar uma rega, faça o Pingo olhar para a gota, inclinar o caule e abrir a flor. Deixe as folhas terminarem o movimento por último.

1. **Prepare a arte.** Em **Importar mascote**, use um SVG com até 128 grupos nomeados no primeiro nível ou até 10 imagens PNG, WebP ou JPG alinhadas, do fundo para a frente. Uma imagem achatada se move como uma peça única. Veja [como o Pingo foi separado em camadas](estudio/pingo/pingo.svg).
2. **Ligue as partes.** Em **Configurar camadas → Hierarquia e física**, faça as folhas acompanharem o caule. Posicione o eixo de rotação na junção e use a mola para as folhas continuarem se movendo depois que o caule parar.
3. **Crie o gesto.** Em **Movimentos → Criar pelo contexto**, descreva um evento e escolha a peça que inicia a ação. As sugestões usam regras locais. Para ajustar o resultado, abra **Editar gesto selecionado → Curvas e comparação**.
4. **Teste a reação.** Use o lápis ao lado de **Testar eventos** para associar cada evento a um gesto e escolher a resposta ao toque.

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

## Anime com um agente

A [skill `animar-mascote`](.agents/skills/animar-mascote/SKILL.md) orienta o agente a estudar o produto, planejar gestos, organizar a arte em camadas e verificar o resultado. Abra o repositório em um agente compatível com skills, anexe sua arte e experimente este pedido.

> Use $animar-mascote com o SVG anexo. O mascote do meu app de leitura é um marcador de página. Anime três momentos. Ele procura a última página lida, espera a sincronização e comemora uma meta. Preserve a silhueta e confira se a ponta continua presa ao livro. Entregue o HTML transparente, o projeto editável e uma folha de poses.

### Continue em outra conversa

A versão 2.1 inclui um [roteiro de direção](.agents/skills/animar-mascote/references/direcao.md), uma [cena desenhada por camada](.agents/skills/animar-mascote/assets/direcao.json) e um [exemplo de integração com HTML](.agents/skills/animar-mascote/assets/interacao.html). O aplicativo usa o mesmo instante para animar a flor e posicionar um indicador na tela.

Ao retomar um trabalho, leve o **projeto aprovado**, o **registro de direção** e os **fontes da interação**. A ficha aceita notas em `direction`. O executor guarda essas notas em `retomada.json`. Mantenha esse arquivo ao lado de `projeto.json` e use-o como ficha para reproduzir a versão aprovada. Em uma conversa com execução de código que não tenha acesso à sua instalação, anexe também o ZIP portátil descrito abaixo. Uma forma de começar é pedir o seguinte.

> Leia animar-mascote/SKILL.md e references/direcao.md. Confira primeiro a pose neutra e a ação com o contato mais difícil. Use as referências anexas, desenhe as trilhas por camada, teste a interação no tamanho real e revise o movimento a 60 fps. Entregue a prévia, o projeto e os arquivos para retomar o trabalho.

### Instale com npx

No computador onde usa o Codex, abra o terminal e execute o comando abaixo. Você precisa de **Node.js 18+ com npx**, **Git**, **Python 3.10+ com venv e pip** e internet na instalação.

```sh
npx github:lucazolvr/animationengine
```

O instalador copia a skill e o editor para `~/.agents/skills/animar-mascote`, cria um ambiente Python isolado e instala Playwright e Pillow. Aproveita Chromium e FFmpeg compatíveis ou baixa os componentes necessários. No Linux, o Chromium pode precisar de bibliotecas adicionais do sistema.

Ao ver **Skill verificada**, abra uma nova sessão do Codex e digite `$animar-mascote`. A instalação vale para o usuário desse computador. Ela não adiciona comandos às conversas do ChatGPT na web.

<details>
<summary><strong>Instalar apenas no projeto, verificar ou remover</strong></summary>

- **Projeto** — na raiz do projeto de destino, execute `npx github:lucazolvr/animationengine --project`. A pasta de destino será `.agents/skills/animar-mascote` no projeto. Este repositório já contém a skill em código-fonte.
- **Verificação** — o instalador renderiza três cenas do Pingo em uma pasta temporária. Repetir o comando com a mesma versão testa a instalação existente.
- **Atualização** — se os arquivos mudarem, o instalador preserva a cópia existente. Mova a pasta da skill para um backup fora do diretório de skills e repita o comando.
- **Remoção** — mova a pasta instalada para fora de `.agents/skills`. O cache compartilhado de navegadores do Playwright é mantido.

</details>

### Alternativa manual no repositório

Use **Python 3.10+** e execute os comandos na raiz do repositório. Se já tiver Chromium, defina `CHROMIUM` com o caminho do executável e pule a instalação do navegador.

```sh
python -m pip install -r requirements-test.txt
python -m playwright install chromium
python .agents/skills/animar-mascote/scripts/animar.py .agents/skills/animar-mascote/assets/exemplo.json --out .qa/pingo
```

Abra **`.qa/pingo/player.html`** para ver o Pingo sentir a brisa, receber água e florescer. Na mesma pasta, `estudio.html` abre o projeto para edição e `poses-01.jpg` mostra sete instantes de cada cena.

### Experimente uma interação do início ao fim

Na raiz do repositório, gere a cena e coloque o HTML de demonstração ao lado do componente.

```sh
python .agents/skills/animar-mascote/scripts/animar.py .agents/skills/animar-mascote/assets/direcao.json --out .qa/rega --fps 60 --review-motion
cp .agents/skills/animar-mascote/assets/interacao.html .qa/rega/
```

Abra `.qa/rega/interacao.html`. Toque em **Regar agora**. Veja a folha ceder e o indicador acompanhar a flor. Em `detalhes-01-01.jpg`, cada linha mostra dois quadros antes e depois de um instante de interesse. Confira o [relatório de movimento](.agents/skills/animar-mascote/references/ficha.md#revisão-de-movimento) antes de ajustar os tempos.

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

<details>
<summary><strong>Levar a skill para outro agente</strong></summary>

```sh
python .agents/skills/animar-mascote/scripts/empacotar.py .qa/animar-mascote.zip
```

O ZIP inclui o editor offline, as instruções e os exemplos. Extraia a pasta `animar-mascote` no diretório de skills do agente. No Codex, use `.agents/skills/` no projeto de destino. Instale as dependências do `requirements.txt` da skill.

Se o agente não descobrir a skill automaticamente, peça que leia o `SKILL.md` extraído. Agentes com execução de código podem gerar os arquivos. Os demais podem criar o roteiro e a [ficha de animação](.agents/skills/animar-mascote/references/ficha.md).

</details>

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

Com as dependências e o Chromium instalados, execute as suítes do motor na raiz do projeto.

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
```

</details>

---

<p align="center">
  <a href="LEIA-ME.md">Guia do editor</a> &nbsp;·&nbsp;
  <a href="MOTOR.md#estados-e-sinais">Estados e sinais</a> &nbsp;·&nbsp;
  <a href=".agents/skills/animar-mascote/references/ficha.md">Ficha da skill</a>
</p>
