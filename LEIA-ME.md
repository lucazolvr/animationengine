# Estúdio de mascotes

Abra **estudio.html** no navegador. A demonstração, as imagens e o editor funcionam localmente. Antes de fechar a aba, use **Exportar → Salvar projeto editável**. Cada projeto JSON guarda um personagem, suas partes, gestos, eventos e sequência.

## Galeria de mascotes

Abra **galeria.html** para comparar as reações de Lume, Pipa e Pingo. Use os controles de velocidade, pausa e repetição para observar o movimento. O botão de ajustes abre o personagem no editor. O botão de download salva um projeto JSON com a velocidade e a reação ao toque escolhidas.

| Personagem | Papel | Gestos na galeria |
| --- | --- | --- |
| Lume | Assistente do salão | Agenda, Confirmar, Conflito |
| Pipa | Raposinha dos correios | Selar, Entregar, Devolver |
| Pingo | Guia de jardinagem | Regar, Florescer, Sem água |

Para ver uma das animações como imagem em uma página, use os arquivos da pasta **exemplos**. Cada SVG tem fundo transparente e pode ser incluído usando a tag `img`. Quando a redução de movimento está ativa, o navegador mantém uma pose estática.

## Motor de cinco canais

Abra **exemplos/controle.html** para dirigir os três personagens juntos. A biblioteca independente está em **motor-mascotes.js**. O guia **MOTOR.md** explica como combinar as ações, controlar os canais, conectar o resultado de uma reserva e usar um projeto importado.

## Experimente primeiro

- Selecione **Lume**. Toque em **Consultar agenda** e depois em **Horário ocupado** para concluir a espera. Teste também **Reserva feita**. O calendário e a reação mudam conforme o resultado.
- Selecione **Pipa**. Compare **Envio feito** com **Falha na entrega**. Uma mesma carta vai até a caixa e pode voltar. Clique em **Reproduzir** para ver a história completa.
- Selecione **Pingo**. Teste **Regar**, **Meta atingida** e **Falta de água**. Em **Florescer → Editar gesto selecionado**, escolha **Flor**. Os botões com porcentagens levam às poses. Arraste a flor no palco ou mude a escala para experimentar. As folhas têm poses próprias.

## Crie a primeira cena

1. Comece pelo que aconteceu no produto. Em **contexto.html** você pode planejar o evento, o efeito esperado e a próxima interação. Pense em um objeto ou parte que torne o evento reconhecível. A Pipa pode trazer a carta de volta quando a entrega falha.
2. Use **Importar mascote**. Para arte vetorial, separe o desenho em até 128 partes no primeiro nível do SVG. Use grupos com nomes, formas e atributos de apresentação, sem folhas de estilo, fontes, scripts, imagens ou links externos. Veja **estudio/pingo/pingo.svg**. A posição inicial do eixo em cada grupo importado é o centro da caixa da parte. Ajuste o eixo antes de criar rotações.
3. Para arte rasterizada, exporte até 10 camadas alinhadas, em ordem do fundo para a frente. Cada uma deve ocupar uma tela do mesmo tamanho. Prefira PNG ou WebP transparente. Use **Oculta em repouso** para um acessório. Para testar, importe os sete PNGs numerados da pasta do Pingo e oculte as gotas em repouso. Uma imagem única se move em bloco. O editor não separa partes automaticamente.
4. Em **Configurar camadas**, associe olhos, boca e uma peça que acompanha o impulso quando a arte incluir essas partes. Em **Criar gesto**, escolha uma parte e um movimento pronto. Ajuste a intensidade e clique em **Gerar poses**. O botão substitui as poses dessa parte. **Desfazer** recupera a versão anterior à geração. Edite os instantes, o centro de rotação e os controles ou arraste a parte no palco. Para mostrar um objeto oculto, selecione **Revelar objeto** ou aumente a opacidade.
5. Troque de parte no mesmo gesto. Experimente **Balanço suave** com atraso de 6% ou 12% em uma orelha ou folha. Deixe o olhar preparar a ação, faça o movimento acontecer, sustente a pose mais informativa e deixe a parte mais leve parar por último. Evite mover o corpo todo quando só uma pata deve girar.
6. Salve o gesto, teste em sequência e ajuste a duração de cada cena. Para repetir, ligue o botão de repetição antes de exportar. Mantenha a mesma pose nas duas pontas quando a intenção for um ciclo contínuo.

## Use o ritmo de um vídeo

Em **Criar gesto → Estudar um vídeo de referência**, abra um vídeo local. Defina a taxa de quadros do arquivo para os botões −1 e +1. Eles avançam por intervalos de tempo. Em arquivos com taxa variável, a posição é aproximada. Marque o início e o fim de uma única ação, entre 0,4 e 60 segundos.

**Analisar ritmo** compara a variação dos pixels em até 181 amostras do trecho. O gráfico destaca o movimento mais forte. Com **Usar o ritmo ao gerar poses** marcado, **Gerar poses** aproxima o intervalo mais rápido do movimento escolhido desse ponto, preservando espaço para a preparação e o fim. O controle de atraso ainda pode deslocar a ação de cada parte. A duração é arredondada para décimos de segundo.

Escolha uma câmera parada e evite cortes, legendas que ocupem muita área e mudanças de tela. A ferramenta mede variação visual. A escolha da ação e da parte do corpo é sua. O vídeo permanece no navegador e fica fora das exportações.

## Evento, sequência e entrega

O lápis junto a **Testar eventos** permite associar um evento a um gesto, configurar o toque e iniciar o HTML em repouso. Para uma reação de produto, marque **Esperar um evento antes de iniciar**. Teste sempre com resultados reais na aplicação. Mostre também uma mensagem textual acessível ao usuário.

- **JSON** é o projeto para continuar em **Abrir projeto**. Como exemplo, abra **estudio/pingo/projeto.json**.
- **HTML interativo** tem fundo transparente, toque, controle por JavaScript e olhar quando configurado. O código abaixo roda no contexto do HTML exportado. Se hospedado em um iframe da mesma origem, acesse a API em `iframe.contentWindow.mascote` depois do carregamento.
- **SVG animado** toca a sequência como imagem, sem JavaScript ou interação. A arte de Pipa e Pingo é vetorial. O Lume conserva as texturas originais, que vão incorporadas ao SVG. O exportador amostra a cena 30 vezes por segundo e simplifica as curvas. O navegador interpola os valores entre poses. A reprodução depende do dispositivo. O arquivo pode aparecer estático em visualizadores sem suporte a animações CSS. O limite por exportação SVG é de três minutos.
- Para comparar a versão original aprovada do Lume, abra **dist/lume.html**. O guia de implementação fica em **guia.html**.

```js
const personagem = window.mascote
personagem.eventos()                     // nomes disponíveis
personagem.evento('Consultar agenda')      // exemplo do Lume
// Quando o serviço confirmar o horário da solicitação atual
personagem.evento('Reserva feita')
// Ou, em caso de conflito, use personagem.evento('Horário ocupado')
```

A API também oferece `cenas()`, `reagir(nomeDaCena)`, `reproduzir()`, `pausar()` e `continuar()`. A busca por nome de cena usa a primeira ocorrência. O HTML muda para poses estáticas quando o navegador pede movimento reduzido. O SVG conserva a pose inicial nesse modo.

## Como reproduzir o build

Python 3 gera os HTMLs com `python build.py`. Os arquivos-fonte do estúdio ficam em **estudio/**. O motor usa curvas cúbicas entre poses e renderiza com `requestAnimationFrame`. **vetor.js** lê as partes do SVG, **editor.js** contém a interface, os movimentos e o analisador, e **svg-export.js** produz a sequência em CSS. Os testes opcionais `python testar.py` e `python estudio/testar.py` usam Playwright, Chromium e Pillow. A variável CHROMIUM aceita o caminho do executável.
