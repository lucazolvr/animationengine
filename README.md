# Estúdio de Mascotes

Crie animações em camadas e faça um personagem reagir ao que acontece na sua aplicação. O Lume consulta a agenda e marca uma reserva. A Pipa entrega uma carta. O Pingo floresce quando a meta é atingida.

**Funciona offline.** Baixe o projeto, extraia a pasta e abra `estudio.html` no navegador. O editor, a galeria e o motor já vêm prontos para uso.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/trio.jpg">
  <img src="docs/trio.webp" width="1152" alt="O Lume confirma uma reserva, a Pipa entrega uma carta e o Pingo floresce.">
</picture>

[Guia de animação](LEIA-ME.md) · [API JavaScript](MOTOR.md) · [Planejamento de gestos](contexto/ADAPTAR.md) · [Exemplos](exemplos/)

## Primeiros passos

No GitHub, clique em **Code → Download ZIP** e extraia o conteúdo. Abra um dos arquivos abaixo na pasta extraída. O GitHub exibe o código dos arquivos HTML quando você clica neles no repositório.

| Arquivo | O que você pode fazer |
| --- | --- |
| `estudio.html` | Importar um personagem, criar gestos e editar a sequência. |
| `galeria.html` | Testar três gestos por personagem, comparar velocidades e baixar cada projeto. |
| `exemplos/controle.html` | Controlar Lume, Pipa e Pingo com JavaScript na mesma página. |
| `contexto.html` | Planejar a reação do personagem a um evento e baixar o roteiro. |
| `dist/lume.html` | Testar as nove expressões do Lume, o olhar, o salto e o toque prolongado. |

### Faça o Lume confirmar uma reserva

1. Abra `estudio.html` e selecione **Lume**.
2. Em **Testar eventos**, clique em **Consultar agenda**. O Lume continua procurando um horário até receber uma resposta.
3. Clique em **Reserva feita** e observe o pincel desenhar a confirmação. Repita a consulta e escolha **Horário ocupado** para comparar as reações.
4. Em **Movimentos**, escolha um gesto e ajuste expressão, olhar, corpo e efeito. Clique em **Adicionar à sequência** para guardar essa combinação como cena.
5. Em **Sequência**, clique em uma cena para ajustar a duração ou a ordem. Use **Reproduzir** e revise os detalhes com os botões **−1** e **+1**.

> **Salve antes de fechar a aba.** Use **Exportar → Salvar projeto editável**. Para continuar mais tarde, use **Abrir projeto** e selecione o JSON. As alterações ficam na memória da aba até serem exportadas.

### Anime seu próprio mascote

1. Escolha um gesto que faça sentido para o personagem. No Pingo, por exemplo, a folha gira na junção com o caule quando recebe uma gota.
2. Clique em **Importar mascote**. Use um SVG simples com até 24 grupos no nível principal ou até 10 imagens PNG, WebP ou JPG alinhadas no mesmo tamanho, do fundo para a frente. Uma única imagem achatada se move inteira.
3. Em **Configurar camadas**, indique quais peças representam os olhos, a boca e a parte que acompanha o impulso. Veja o [SVG em camadas do Pingo](estudio/pingo/pingo.svg).
4. Em **Criar gesto**, escolha uma parte e ajuste o centro de rotação. Use **Gerar poses** ou mova a peça diretamente no palco em instantes diferentes. Repita para as outras partes e clique em **Salvar gesto e adicionar à sequência**.
5. No lápis ao lado de **Testar eventos**, associe cada evento a um gesto. Escolha a reação ao toque e se o personagem deve começar em repouso.

Se tiver um vídeo de referência, abra **Criar gesto → Estudar um vídeo de referência**. Marque um trecho e clique em **Analisar ritmo**. A ferramenta mede a variação visual para sugerir o momento de maior movimento. Você escolhe as partes e as poses. O vídeo é processado no navegador e fica fora das exportações.

## Escolha o formato de saída

| Formato | Quando usar |
| --- | --- |
| **JSON** | Reabrir o projeto no editor ou carregar o personagem no motor JavaScript. |
| **HTML interativo** | Usar o personagem com fundo transparente, reação ao toque e controle pela API `window.mascote`. |
| **SVG animado** | Mostrar uma sequência pronta como imagem, sem JavaScript. O limite é de três minutos por exportação. |

Para colocar um SVG em uma página, use uma imagem externa. Assim os identificadores das camadas ficam isolados.

```html
<img src="./exemplos/pingo-animado.svg" width="280" alt="O Pingo recebe água e floresce">
```

## Conecte o mascote à sua aplicação

Copie `motor-mascotes.js` para a pasta da página. Salve o exemplo abaixo como `demo.html` ao lado da biblioteca e abra no navegador. Os três botões simulam eventos locais. Para testar sem copiar o código, abra [exemplos/agenda.html](exemplos/agenda.html).

```html
<!doctype html>
<html lang="pt-BR">
<meta charset="utf-8">
<title>Agenda do Lume</title>
<div id="lume" style="max-width:420px;aspect-ratio:640/430"></div>
<div id="acoes"></div>
<p id="estado" role="status"></p>
<script src="./motor-mascotes.js"></script>
<script>
  const lume = MotorMascotes.montar(document.getElementById('lume'), 'lume')
  for (const nome of lume.eventos()) {
    const botao = document.createElement('button')
    botao.textContent = nome
    botao.onclick = () => {
      lume.evento(nome)
      document.getElementById('estado').textContent = nome
    }
    document.getElementById('acoes').append(botao)
  }
</script>
</html>
```

Em produção, dispare `lume.evento('Reserva feita')` só depois de o sistema confirmar a operação. Mantenha a resposta visível em texto. Com a preferência de movimento reduzido ativa, o motor mostra uma pose estática.

Para experimentar a Pipa ou o Pingo, use `'pipa'` ou `'pingo'` como segundo argumento de `montar`. Consulte [MOTOR.md](MOTOR.md) para controlar expressão, olhar, corpo e efeitos, importar um projeto próprio e interromper uma ação.

## Desenvolvimento

Os HTMLs prontos e a biblioteca são gerados a partir das pastas `src/`, `contexto/` e `estudio/`. Edite os arquivos-fonte para preservar as alterações na próxima geração.

| Onde editar | Responsabilidade |
| --- | --- |
| `estudio/motor.js` e `estudio/canais.js` | Interpolação, movimento, expressão e efeitos. |
| `estudio/biblioteca.js` e `estudio/galeria.html` | Personagens e controles da galeria. |
| `estudio/editor.js` e `estudio/painel.js` | Interface, sequência, eventos e análise de ritmo. |
| `estudio/biblioteca.js` e `estudio/svg-export.js` | Integração JavaScript e exportação de SVG. |
| `src/` e `contexto/` | Arte e interações do Lume e planejador de cenas. |

Na raiz do projeto, use Python 3 para gerar os arquivos. Esta etapa usa apenas a biblioteca padrão.

```sh
python build.py
```

### Testes

Para executar os testes em um ambiente Python com Playwright, Pillow e Chromium, rode os comandos abaixo na raiz.

```sh
python -m pip install -r requirements-test.txt
python -m playwright install chromium
python testar.py
python estudio/testar.py
python estudio/testar_motor.py
python estudio/testar_galeria.py
```

Se já tiver Chromium instalado, defina a variável de ambiente `CHROMIUM` com o caminho do executável.
