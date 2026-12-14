# Motor de mascotes para navegador

Abra `exemplos/controle.html` com a pasta descompactada. Na Pipa, toque em **Entregar**. Com a carta em voo, mude a expressão e toque em **Saltar juntos**. O movimento da carta continua. No Lume, use **Ver agenda** e experimente os dois resultados. Os comandos da página simulam eventos locais.

## Incorporar o Lume

Copie `motor-mascotes.js` para seu projeto. A biblioteca inclui Lume, Pipa e Pingo, funciona sem dependências ou conexão externa e usa um Shadow DOM por personagem. Use um elemento vazio para cada instância. Para uma página com scripts de terceiros restritos, sirva a biblioteca pelo seu próprio domínio.

```html
<div id="assistente" style="width:min(100%, 440px);aspect-ratio:640/430"></div>
<p id="estado" role="status"></p>
<script src="./motor-mascotes.js"></script>
<script>
  const lume = MotorMascotes.montar(document.getElementById('assistente'), 'lume')
  const estado = document.getElementById('estado')
  let pedido = 0

  // A aplicação deve chamar esta função com uma operação que devolva
  // 'confirmada' ou 'ocupado' após validar a reserva.
  async function acompanharReserva(operacao) {
    const atual = ++pedido
    lume.evento('Consultar agenda')
    estado.textContent = 'Consultando a agenda…'
    try {
      const resultado = await operacao()
      if (pedido !== atual) return
      if (resultado === 'confirmada') {
        lume.evento('Reserva feita')
        estado.textContent = 'Reserva confirmada.'
      } else if (resultado === 'ocupado') {
        lume.evento('Horário ocupado')
        estado.textContent = 'Esse horário está ocupado.'
      } else {
        throw new Error('Resposta desconhecida')
      }
    } catch (erro) {
      if (pedido !== atual) return
      lume.repouso()
      estado.textContent = 'Não foi possível verificar a reserva.'
    }
  }
</script>
```

Os nomes disponíveis podem ser consultados em `lume.eventos()`. **Consultar agenda** continua examinando as linhas até a próxima resposta. O contador acima impede que a resposta de uma consulta anterior mude o rosto depois da atual. As regras de disponibilidade e o registro das reservas ficam a cargo do sistema do salão.

## Combinar os canais

```js
lume.evento('Reserva feita')             // contexto e objeto da cena
lume.humor('curious')                    // expressão persistente
lume.olhar(.9, -.3)                      // ponto à direita e um pouco acima
lume.corpo('jump', { height: 36, air: 22 })
lume.efeito('shine', { amount: 85 })
```

| Chamada | Opções |
| --- | --- |
| `evento(nome)` | Inicia a reação configurada. Confira os nomes em `eventos()`. |
| `humor(id)` | `free`, `happy`, `curious`, `doubt`, `sad`, `sleep`, `surprise`, `thinking`. |
| `olhar(id)` | `cursor`, `left`, `front`, `right`, `up`, `down` ou dois números entre −1 e 1. O eixo Y cresce para baixo. |
| `corpo(id, opcoes)` | `jump`, `nod`, `recoil`, `float`, `off`. A amplitude `height` vai de 6 a 48 unidades. O voo `air` vai de 12 a 40 intervalos a 60 Hz. |
| `efeito(id, opcoes)` | `shine`, `hearts`, `confetti`, `off`. A opacidade `amount` vai de 10 a 100. |
| `liberar()` | Devolve à cena o controle da expressão e do olhar e encerra os impulsos manuais. |
| `repouso()` | Interrompe a sequência ou a espera e volta à pose inicial. |
| `reagir(nome)` | Inicia uma das cenas salvas em `cenas()`. |
| `reproduzir()`, `pausar()`, `continuar()` | Controlam a reprodução. |
| `destruir()` | Cancela o ciclo e retira o personagem da página. |

`opcoes()` devolve os identificadores e rótulos. Ações e efeitos temporários podem se sobrepor à cena. O disparo mais recente de um canal toma o lugar do anterior nesse canal. O humor e o alvo permanecem até outro comando ou até `liberar()`. O sistema operacional pode pedir movimento reduzido. Nesse modo o player mostra a pose representativa de cada cena e recusa impulsos e partículas avulsas. A aplicação deve continuar mostrando o estado em texto.

## Seu personagem

1. Em `estudio.html`, importe o desenho em camadas. Selecione **Configurar camadas** e atribua os olhos, a boca e uma parte para balançar no impulso, como folha ou orelha. A sombra é opcional. Ajuste o nível do chão para coincidir com o ponto de apoio.
2. Escolha um gesto ou crie poses próprias com objetos do personagem. Para alternar expressões em uma imagem simples, mantenha olhos e boca em camadas separadas. A abertura dos olhos e a escala da boca dependem do desenho que você fornecer. Os personagens prontos também possuem animações próprias.
3. Escolha a expressão, o olhar, o corpo e o efeito. Cada botão triangular testa o canal ao lado. **Ajustar tempo e intensidade** permite regular o impulso e o efeito. O início automático segue a ação. Um início manual posiciona os dois acentos em uma porcentagem da duração.
4. **Adicionar à sequência** guarda uma cópia das escolhas. Clique na cena para mudar seus controles. Os botões −1 e +1 percorrem o tempo da sequência em passos de 1/60 s. O quadro 0 é o início. A velocidade de reprodução altera a duração percebida.
5. Salve o projeto JSON, mantenha o arquivo disponível no seu site e carregue-o na biblioteca. A consulta a seguir roda em uma página servida por HTTP. Para abrir diretamente do disco, use o HTML interativo exportado.

```js
const resposta = await fetch('./meu-mascote.json')
if (!resposta.ok) throw new Error('Falha ao abrir o projeto')
const projeto = await resposta.json()
projeto.startIdle = true
const personagem = MotorMascotes.montar(document.querySelector('#personagem'), projeto)
personagem.evento(personagem.eventos()[0])
```

Use `MotorMascotes.criar('pipa')`, `MotorMascotes.criar('lume')` ou `MotorMascotes.criar('pingo')` para obter uma cópia editável de um exemplo. O HTML exportado expõe os mesmos comandos em `window.mascote`. No SVG exportado a sequência é fixa e as interações não são executadas.

## Movimento e verificação

A trajetória do salto segue uma parábola. A altura é `4 × H × u × (1 − u)`, com u de 0 a 1. O salto padrão prepara o corpo durante seis quadros e separa os dois apoios por 22 intervalos, aproximadamente 367 ms. Há 21 quadros intermediários no ar, cerca de 350 ms. A amplitude de 36 unidades é uma escolha para o palco de 640 × 430. O motor encurta a preparação e o voo quando faltaria tempo para o pouso. A compressão mantém a base no chão e a sombra fica fora do corpo.

O arquivo `estudio/canais.js` define os acentos, a trajetória e os efeitos. `estudio/motor.js` aplica as poses ao desenho. `estudio/painel.js` configura os controles. `estudio/biblioteca.js` cria instâncias isoladas. Execute `python build.py` para gerar o editor e a biblioteca. Para validar com Playwright e Chromium, rode `python estudio/testar.py` e `python estudio/testar_motor.py`. Se for necessário, defina a variável de ambiente CHROMIUM com o caminho do executável.

## Projetos da galeria

`MotorMascotes.galeria()` lista os três projetos incluídos. Cada entrada contém o identificador, o nome, as versões, as cores e o papel do personagem. Use `criar` para obter uma cópia independente das camadas, poses e eventos.

```html
<div id="vaso" style="max-width:440px;aspect-ratio:640/430"></div>
<button id="regar">Regar</button>
<button id="flor">Florescer</button>
<script src="./motor-mascotes.js"></script>
<script>
  const projeto = MotorMascotes.criar('pingo')
  const pingo = MotorMascotes.montar(document.getElementById('vaso'), projeto)
  document.getElementById('regar').onclick = () => pingo.evento('Regar')
  document.getElementById('flor').onclick = () => pingo.evento('Meta atingida')
</script>
```

- `pingo.velocidade(0.5)` ajusta a velocidade. Os valores aceitos são 0.25, 0.5, 1, 1.5 e 2.
- `pingo.estado()` retorna o tempo em segundos, o identificador do gesto e os indicadores `rodando` e `pausado`.
- `pingo.destruir()` encerra a instância e remove o botão. Uma nova montagem no mesmo elemento também encerra a anterior.

Nos projetos JSON, `sx` e `sy` multiplicam a escala nos dois eixos. O valor `reveal` controla a máscara retangular de uma camada com `curtain`. Os três usam porcentagens e têm valor padrão de 100. A fase de piscada em segundos é configurada em `blinkOffset`.

Para verificar os personagens da biblioteca, a galeria, o editor e o planejador de cenas, execute `python estudio/testar_galeria.py` após `python build.py`.

## Estados e sinais

No player HTML ou em `MotorMascotes.montar`, um projeto pode conter `machine`. O estado inicial tem precedência sobre a reprodução automática. O exemplo abaixo usa os eventos do Lume.

```js
const projeto = MotorMascotes.criar("lume")
projeto.machine = {
  initial: "pronto",
  states: {
    pronto: {on: {consultar: "esperando"}},
    esperando: {
      event: "Consultar agenda",
      on: {sucesso: "feito", falha: "ocupado", cancelar: "pronto"}
    },
    feito: {event: "Reserva feita", after: "pronto", on: {}},
    ocupado: {event: "Horário ocupado", after: "pronto", on: {}}
  }
}
MotorMascotes.validar(projeto)
const bot = MotorMascotes.montar(document.querySelector("#lume"), projeto)
bot.sinal("consultar")
// Quando o aplicativo confirmar a reserva, execute bot.sinal("sucesso").
```

`sinal(nome)` retorna false quando o estado não permite aquele sinal. `estadoAtual()` devolve o nome do estado ou null fora da máquina. Um estado com `event` executa a ação associada uma vez. Ele pode permanecer aguardando outro sinal ou passar ao estado `after` no fim da cena. Um toque ou chamada direta de evento ou reprodução sai da máquina. Use `reiniciarEstados()` para retomar o fluxo. A API funciona no HTML e na biblioteca. As exportações de vídeo e SVG seguem a sequência fixa.

## Camadas e movimentos

```js
const api = MotorMascotes
const p = api.criar("pingo")
p.layers[0].parent = "part4"
p.layers[1].parent = "part0"
p.layers[1].spring = {strength: 56, frequency: 3.5, damping: 0.55}
const sugestoes = api.sugerir({context: p.role, event: "Regar o jardim"})
const gesto = api.compor(p, {
  event: "Primeira gota", template: sugestoes[0].id, target: "part0",
  prop: "part6", motion: {fx: "water", count: 10, at: 46}
})
p.custom.push(gesto)
p.events.push({name: gesto.name, action: gesto.action})
p.clips.push(structuredClone(gesto))
api.validar(p)
const planta = api.montar(document.querySelector("#planta"), p)
planta.evento("Primeira gota")
```

`movimentos()` lista as receitas. `trilha("Concordar", {intensity: 0.8, mirror: true})` devolve poses normalizadas que podem ser colocadas em `gesto.tracks.part0`. `compor` devolve um gesto sem alterar o projeto. Adicione-o ao projeto antes de criar o próximo para obter um novo identificador. `validar` testa uma cópia e lança uma exceção em caso de dados inválidos.

Os vínculos `parent` usam IDs part0, part1, em ordem de pintura. O motor compõe as transformações dos ancestrais, preserva a ordem visual e multiplica as opacidades. Um filho herda o deslocamento e o giro do pai. Ao migrar, retire do filho esses movimentos já gravados. Deixe a sombra e objetos independentes sem pai. A mola é amostrada a 120 Hz para obter poses repetíveis ao avançar e voltar. No editor, o controle de Bézier grava `curve` na pose de partida. Os marcadores `markers` pertencem ao gesto e servem de referência ao editar trilhas.

Consulte os [campos e intervalos](.agents/skills/animar-mascote/references/ficha.md) dos efeitos e poses. A biblioteca usa IDs de camada. A skill também aceita os nomes e os converte em IDs.

## Mãos, pés e objetos em movimento

Nos projetos personalizados, o motor resolve as dependências no palco e preserva a ordem de desenho. Para prender o antebraço entre o ombro e a mão, defina o pivô no ombro, vincule o braço ao tronco e use `layers[i].span = {to: "part5", end: [400, 181]}`. A mão de destino deve ser independente do braço. Fixe uma sola durante o apoio com `clip.pins = [{part: "part3", point: [295,310], at: [295,310], start: 0.2, end: 0.7, fade: 0.06}]`. Use `target` para que o destino acompanhe um objeto. Para acionar a mesma coreografia em um evento, guarde também a cópia atualizada do gesto em `custom` antes de montar o player.

A validação detecta referências quebradas, ciclos e apoios conflitantes. O executor da skill mede posições, visibilidade, faixa de alcance e conectividade da silhueta conforme os campos da [ficha](.agents/skills/animar-mascote/references/ficha.md#articulações-e-apoio). Os vínculos ajustam o comprimento de uma peça por vez. A direção da dobra de um cotovelo e as poses dos dedos continuam sob controle de quem anima.

### Mãos articuladas

Em projetos com dedos separados, `layers[i].basis` orienta os eixos de escala segundo a direção de repouso da peça. Um segundo contato `axis: {point: [304,195], at: [304,195]}` dentro de um item de `clip.pins` faz a mão acompanhar também o giro e a escala do objeto. A correção acontece ao redor do primeiro ponto e a pose corrigida serve de partida se outro evento interromper o gesto.

A ficha aceita `hands` por projeto e `grip` por contato. O editor e a biblioteca conferem a anatomia declarada e a ordem das camadas. As medições por quadro e por pixel são feitas pelo executor da skill. Consulte o [guia com o exemplo do cartão](.agents/skills/animar-mascote/references/ficha.md#mãos-e-pegadas). O SVG mantém amostras sincronizadas de 60 Hz para os dedos e os pontos de contato.

## Coordenar um gesto com a interface

A partir da versão 2.1, chame `pose(nome, t)` para desenhar um instante e pausar a reprodução. O tempo é normalizado entre 0 e 1. A primeira cena com o nome indicado é usada. Nomes desconhecidos e tempos inválidos retornam `false`. Com `continuar()`, a sequência volta a avançar do ponto selecionado. Ao usar um relógio externo, trate a preferência de movimento reduzido no código da página.

```js
const ator = MascoteExportado.montar(document.querySelector('#planta'))
ator.pose('Primeira rega', 0.59)
const flor = ator.ponto('Flor')
if (flor) {
  const selo = document.querySelector('#selo')
  selo.style.position = 'fixed'
  selo.style.left = flor.x + 'px'
  selo.style.top = flor.y + 'px'
}
```

Carregue antes o arquivo `componente.js` gerado pela skill com a [ficha do exemplo](.agents/skills/animar-mascote/assets/direcao.json). A biblioteca completa oferece os mesmos métodos em `MotorMascotes.montar(elemento, projeto)`.

`ponto(nome, x, y, espaco)` usa o pivô da camada quando faltam coordenadas. Aceita o ID ou nome único e retorna `null` se não encontrar a peça. `tela` é o padrão, em pixels CSS relativos à janela. Use `palco` para coordenadas no SVG. Consulte o [exemplo responsivo](.agents/skills/animar-mascote/assets/interacao.html) para coordenar uma animação inteira.

## Marcadores e interrupções

Os três formatos interativos usam o mesmo relógio. No HTML autônomo, use `window.mascote`. Para um componente, use `MascoteExportado.montar(elemento)`. Na biblioteca, use `MotorMascotes.montar(elemento, projeto)`. O exemplo pressupõe a ficha [objetos.json](.agents/skills/animar-mascote/assets/objetos.json).

```js
function capturar(ator, retratoPNG, mostrar) {
  const remover = ator.assinar('marcador', sinal => {
    if (sinal.cena === 'Selfie' && sinal.marcador === 'Flash') {
      ator.slot('foto', retratoPNG)
      mostrar()
    }
  })
  ator.evento('Selfie')
  return remover
}

// No player.html, chame capturar(window.mascote, foto, revelar).
// Na página do app, use o componente gerado com o mesmo projeto.
const ator = MascoteExportado.montar(document.querySelector('#ator'))
const cancelarEscuta = capturar(ator, foto, revelar)
// Ao sair da tela, execute cancelarEscuta() e ator.destruir().
```

- Declare `markers: [{name:'Flash',t:0.46}]` na cena. `assinar(tipo, função)` aceita `marcador`, `conclusao` e `interrupcao`. Retorna uma função para cancelar essa assinatura ou `false` se inválida. Cada sinal tem `tipo`, `cena`, `marcador` (ou `null`), `progresso` normalizado e `reduzido`.
- O player percorre em ordem os marcadores cruzados numa atualização. Cada volta da sequência é uma nova passagem. Pausar preserva a posição. Trocar de cena interrompe a anterior e descarta seus próximos sinais, inclusive quando a troca ocorre dentro de um callback. A destruição é silenciosa e definitiva.
- `pose(nome, t)` ou `pose(indice, t)` seleciona uma posição sem disparar os marcadores anteriores nem a conclusão. Os índices da API começam em zero. Se houver uma passagem em andamento, ela é interrompida. `continuar()` segue a sequência depois desse ponto.
- Com movimento reduzido, a cena disparada exibe uma pose estática, entrega os marcadores em ordem e conclui uma vez, sem repetir automaticamente. Um resultado de negócio deve sempre vir do aplicativo. Um marcador decide quando exibir um resultado já disponível.
- Repouso, pausa e pose estática dispensam quadros contínuos. Um novo comando, o cursor, um impulso ou a mudança de preferência de movimento reativa o trabalho necessário. Após remontagem ou destruição, a referência antiga recusa comandos, não emite sinais e informa `rodando: false`.

## Conteúdo por camada

Na ficha, use o nome da camada como chave de `slots`. No projeto editável, a declaração fica em `layers[i].slot`, junto com a peça. O identificador é único por personagem e acompanha a camada. A caixa `[x,y,largura,altura]` usa coordenadas de palco em repouso. A sobreposição fica dentro da peça, respeitando seu pivô, recorte, opacidade, hierarquia e contatos.

```json
{
  "slots": {
    "meu.foto": {"id":"foto","type":"image","box":[400,127,46,74],"radius":5,"fit":"slice"},
    "Corpo": {"id":"placar","type":"text","box":[284,180,72,34],"initial":"9/10","color":"#ffffff"}
  }
}
```

Use `ator.slot('placar','10/10')` ou `ator.slot('foto',dados)`. Imagens aceitam URLs de dados base64 PNG, JPEG ou WebP com cabeçalho correspondente e até 8 MiB de texto codificado. O navegador decodifica a imagem. Use `meet` para preservar a imagem inteira ou `slice` para preencher a caixa. Textos simples aceitam até 512 unidades UTF-16. Valores incompatíveis e nomes inexistentes retornam `false`. Passe `null` para restaurar `initial` ou retirar a sobreposição. Uma troca em tempo de execução vale só para aquela instância.

## Alvos na página

```js
ator.acompanhar('#resultado', {anchor:[0.5, 0.5]})
ator.acompanhar(botao, {
  arm:'Braço direito', hand:'Mão direita', reach:106, anchor:[0.5, 0.5]
})
```

Sem braço, o comando dirige o olhar de um personagem com olhos configurados. Para apontar, use um segmento com `span.to` ligado à mão e o mesmo pai na mão e no segmento. O limite é o menor entre `reach` e o máximo de `span.range`, em unidades locais. A âncora usa frações da caixa do elemento. O vínculo mede rolagem, tamanho e transformações com a matriz do palco. Uma peça já presa a um objeto deve ser liberada antes de apontar, pois o alvo temporário tem prioridade.

O comando retorna `false` para alvos ou ligações inválidas. Consulte `ator.alvo()` depois do próximo quadro para distinguir `ok`, `ausente` e `fora-do-alcance`. Use `ator.soltarAlvo()` ao terminar. Uma nova cena ou pose, repouso, liberação e desmontagem também removem o vínculo. Aplique o comando depois de iniciar o evento. Para testar, copie [alvo.html](.agents/skills/animar-mascote/assets/alvo.html) para a pasta do componente de `objetos.json`. O exemplo usa um desenho local sem acessar a câmera.
