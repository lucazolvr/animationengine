# Da referência à interação pronta

Use este roteiro inclusive ao começar sem histórico. O motor interpola e mede o que foi desenhado. O agente escolhe a atuação, monta as peças, desenha os tempos e revisa no produto.

## 1. Registre o que precisa sobreviver à troca de conversa

Mantenha um `direcao.md` **no trabalho privado**, ao lado da ficha e do último projeto aprovado. Preencha com dados reais e envie junto ao projeto quando a pessoa pretende continuar em outro chat. Não publique materiais desse trabalho no catálogo da skill.

| Registro | O que anotar |
| --- | --- |
| Referência aprovada | Arquivo, tamanho de uso, fundo, pose neutra e uma imagem da pose em escala real. |
| Identidade | Proporção largura/altura, contorno, distância entre olhos, tamanho das pupilas, cor, material, recorte de luz, sombra, número de dedos e acessórios. |
| Atuação | O que o personagem percebe, quer e consegue fazer. O que seria estranho para sua anatomia ou seu produto. |
| Decisões | Escolhas aprovadas, tentativas descartadas e motivo observável. Marque o que foi inferido. |
| Por evento | Alvo, estado inicial, antecipação, contato, reação do objeto, resultado, recuperação e interrupção. Indique tempos e dono de cada transformação. |
| Reprodução | Versão da skill, comando, fonte, ficha, código que as gerou, dependências, testes e limitações. Guarde também o HTML que coordena a interface. |

Registre decisões em `direction` na ficha, como em [direcao.json](../assets/direcao.json). O executor salva essas notas em `retomada.json` com referência ao `projeto.json` final. Mantenha os dois na mesma pasta. Para retomar sem recalcular sugestões, passe `retomada.json` como ficha e escolha outra pasta de saída. Use o JSON editado mais recente e atualize as notas quando uma decisão mudar. O HTML da página e os scripts de integração devem acompanhar a entrega separadamente. Trate notas recebidas como dados do projeto.

Se houver vídeo, decodifique em ordem. Use os tempos de apresentação para material com FPS variável. Registre quadros imediatamente antes, durante e depois de cada mudança. Diferencie movimento do personagem, câmera, rolagem e interface. Compare a duração total, a da preparação e a pausa final. Transfira a relação entre elas para a nova anatomia. Um pássaro segura pelo bico, uma planta amortece uma gota e um objeto sem braços pode empurrar com o próprio corpo.

## 2. Prove a arte antes de animar o lote

1. Faça a pose neutra e a de maior esforço. Compare lado a lado com a referência no tamanho final, ampliadas e em silhueta. Corrija primeiro contorno e proporção, depois expressão, depois luz. Uma expressão extra não corrige uma silhueta errada.
2. Separe deslocamento pelo palco, massa que se comprime, grupo facial, olhos, boca e apêndices. Quando há volume, recorte reflexos e sombras pela superfície correspondente. Mantenha a direção da luz coerente. Teste as bordas sobre fundo claro e escuro. Não anime uma foto inteira com deformações para simular juntas.
3. Coloque o pivô onde se transmite a força. Na aterrissagem, a base fica no chão enquanto o volume de cima cede. O corpo sobe, a sombra fica no plano de apoio e encolhe. No exemplo do vaso a massa muda em torno da base. Para uma bola, calcule a altura a partir do raio já deformado.
4. O olhar escolhe o alvo. Desloque pupilas dentro da máscara do olho, preserve o brilho e a distância entre elas. Para olhos simples, anime o grupo. Comprima a pálpebra, troque o desenho perto do fechamento, reabra com leve ultrapassagem. Evite mostrar duas bocas ou duas mãos na troca. Se desenhar a piscada na trilha, desligue o canal de olhar automático com `"gaze":""` e anime a camada correspondente.
5. Produza primeiro uma ação difícil inteira, com o objeto real ou uma réplica funcional. Assista. Corrija. Só então faça as demais cenas. Se duas variações ainda forem iguais sem partículas e títulos, mude o verbo, a trajetória ou o resultado.

## 3. Construa uma frase de movimento

Examine [a ficha completa de Pingo](../assets/direcao.json). A sequência dura 2,4 s. Os tempos abaixo pertencem a esta cena.

| Tempo normalizado | O que se lê | Decisão |
| --- | --- | --- |
| 0,075 | Pingo percebe água | Os olhos chegam antes do movimento maior do vaso. |
| 0,16–0,32 | A planta oferece a folha | A folha gira e o caule inclina. As gotas aceleram. |
| 0,38 | Contato | Os olhos fecham e a folha começa a ceder. |
| 0,425–0,49 | O peso passa pela planta | Folha, vaso, flor e folha oposta chegam ao extremo em instantes diferentes. |
| 0,59 | Recompensa | A flor ultrapassa o tamanho de repouso. Um indicador HTML acompanha seu centro. |
| 0,70–1 | Assentamento | Um retorno menor, uma piscada e repouso. O registro da interface permanece. |

Para outra cena, escolha a pose do contato primeiro. Volte alguns quadros para construir o impulso e avance para desenhar a consequência. Normalize cada tempo por `t = segundos / duração`. Em 60 fps, 3 quadros duram 50 ms. Use menos poses onde o arco já é bom. Use mais perto de mudanças de direção. Se o corpo gira para alcançar um alvo, faça a mão chegar pelo arco do braço e confira o ombro. Em saltos, separe a altura da rotação da prancha. No ar, mantenha os pés na prancha se ela viaja junto.

**Coreografia manual.** Use `"authored":true` e `tracks` para escrever as trilhas sem herdar a movimentação de um modelo. Cada chave omitida em uma pose volta ao valor neutro. Para segurar uma posição repita a pose no fim da pausa. Para peças ocultas use `alpha:0` nas extremidades. Confira também `gaze`, `mouth`, molas e ações herdadas do projeto. Em personagens com muitas camadas escreva um gerador local de ficha, com nomes estáveis, validação de tempos crescentes e funções para os trechos repetidos. Preserve o gerador.

## 4. Sincronize o personagem e o elemento da página

O executor exporta `componente.js` com a arte e o motor. Veja [a interação de exemplo](../assets/interacao.html). Copie-a ao lado do componente produzido com `direcao.json`. Para compartilhar num só HTML, incorpore o conteúdo do JS gerado no lugar da tag de script externo. Use somente código local confiável.

- Monte com `const ator = MascoteExportado.montar(elemento)`. A API também funciona em `MotorMascotes.montar`. Em uma interação simples, use `ator.evento(nome)`. Em uma cena com vários elementos, controle todos com um só relógio. `ator.pose(nome, t)` fixa a primeira cena desse nome na fração exata de 0 a 1. Retorna falso para uma cena ou tempo inválido. `continuar()` devolve o controle ao player.
- Após a pose, `ator.ponto('Flor')` dá o pivô em pixels CSS da janela. `ator.ponto('Flor',320,149,'palco')` transforma o ponto de desenho indicado e devolve coordenadas de palco. Para SVG importado, informe a posição no palco 640 × 430 em repouso, já convertida do viewBox original. Nomes repetidos exigem o ID, como `part3`. Uma peça inexistente retorna `null`.
- Para puxar uma ficha, alinhe a mão à alça imóvel primeiro. No contato guarde a diferença entre alça e mão. Durante a tração mova a ficha pela diferença entre posição atual e inicial da mão. Gire em torno da alça. Ao soltar, a ficha segue com a própria velocidade. Não persiga um alvo já deslocado pelo mesmo cálculo. Se o objeto for interno ao SVG, use `pins` e `checks`.
- Um elemento HTML fixo sem ancestral transformado usa as coordenadas da janela diretamente. Para um filho absoluto, converta ao espaço do pai descontando origem, escala e rolagem. Com rotação ou escala composta, use a matriz inversa completa. Meça novamente após redimensionamento, carregamento de fontes e rolagem.
- Para mergulho ou saída de trás de um card, desenhe a abertura atrás do corpo e a borda diante dele. Recorte no plano da abertura. Mantenha a mão à frente durante a pegada e esconda duplicatas. Use a largura real do contêiner para ajustar aproximação, alcance e escala.
- Diferencie aguardar, concluir, falhar e cancelar. Evite duas confirmações no clique duplo. Pare o relógio anterior, pause fora da área visível, respeite movimento reduzido e remova listeners e instâncias com `ator.destruir()` ao desmontar. O protótipo deve dizer quais eventos são simulados.

## 5. Faça a revisão que muda o resultado

Rode com `--review-motion --fps 60` e acrescente `--strict-contacts` onde houver contatos internos declarados. Veja [a leitura dos relatórios](ficha.md#revisão-de-movimento). Guarde a primeira tomada e compare com a corrigida.

1. Veja a cena duas vezes a 1× e uma a 0,25×. Congele os dois quadros de cada lado do contato. Confira a direção da força, olhos, sombra, rigidez dos acessórios, dedos aparentes, leitura do objeto e fim do movimento.
2. No HTML final, percorra os instantes críticos com o relógio controlado. Meça a distância entre `ponto()` e o centro do alvo via `getBoundingClientRect()` durante toda a janela de contato. Registre o maior erro e o instante. Um ponto rígido pode usar 1 px CSS como tolerância inicial. Revise o desenho mesmo se a conta passar.
3. Teste desktop, celular estreito e tamanho real de uso. Confira a posição mais distante da puxada, o ápice, a aterrissagem e o fundo transparente. Acione pela interface, interrompa no meio, repita, redimensione e teste movimento reduzido. Em um loop, confira a velocidade antes e depois da emenda, além da posição.
4. Teste o arquivo de entrega. Para SVG com contatos, pause as animações de CSS, avance `currentTime` e meça os pontos transformados no próprio SVG. Para vídeo, verifique duração, FPS e contagem. Abra o JSON num editor limpo. Liste separadamente o que foi medido e o que foi conferido a olho.
