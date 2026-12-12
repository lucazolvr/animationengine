# Do personagem ao movimento

Abra `contexto.html` na raiz do kit, escolha uma situação e use **Carregar ficha**. Edite o exemplo ou comece em branco. **Baixar roteiro** gera um arquivo de texto para orientar a criação, com um evento por ficha. Os desenhos e as animações são autorais e precisam ser implementados para cada novo personagem.

## Planeje pelo produto

1. Liste os momentos em que a pessoa precisa entender algo. Escolha os eventos reais que indicam cada momento, incluindo cancelamentos. Uma interação de leitura pode ter somente “trecho marcado” e “leitura retomada”. Use quantos eventos fizerem sentido.
2. Para cada evento, escreva o que mudou e qual é a próxima ação. Defina também quando o personagem deve ficar quieto. Exemplo: durante a digitação de uma senha, um mascote discreto pode cobrir os olhos e ficar imóvel.
3. Inventarie silhueta, material, apoios, partes móveis, acessórios e limites da marca. Defina o gesto mais característico. Se trocar o desenho por qualquer outro e tudo continuar fazendo o mesmo sentido, procure um detalhe mais próprio do personagem.
4. Registre antecipação, gesto principal e pose de leitura. Anote duração, repetição, interrupção, pose estática e texto acessível. Em uma superfície de 32 px, experimente mostrar somente a parte móvel principal.
5. Escolha a técnica. Para uma ilustração plana com peças independentes, use grupos SVG com pivôs locais. Para pintura detalhada, use camadas transparentes com máscaras. Se a ação envolve girar o personagem para revelar outro lado, desenhe quadros de poses-chave ou use um modelo 3D com articulações. Para um personagem abstrato, frequência e intensidade da luz podem comunicar o gesto inteiro.
6. Teste com pessoas que desconhecem o roteiro. Registre o que elas entenderam, o que fariam a seguir e se algo distrai. Simplifique o gesto se as interpretações variarem muito.

## Arquivos para editar

- `modelo.html` contém os desenhos e os controles. Cada exemplo ocupa um artigo. Mantenha uma classe ou grupo para cada parte móvel. Use IDs únicos em gradientes e máscaras.
- `cenas.js` descreve o papel, a anatomia e a personalidade. Cada cena contém o evento, a mensagem, o gesto e a alternativa estática, nesta ordem.
- `estilo.css` define poses finais por personagem e evento. Coloque apenas as transições dentro de `prefers-reduced-motion:no-preference`. Descreva uma pose legível antes de escrever os quadros intermediários.
- `controle.js` dispara a comparação, interrompe animações e exporta as fichas. Para incluir outro personagem, adicione seu artigo, opção de seleção, dados e tempos. Para outras situações, atualize os botões e os eventos correspondentes.
- `eventos.js` fornece um exemplo independente para o caso de uma operação assíncrona. A comparação simula eventos localmente. A ligação com o produto é feita no aplicativo.
- Rode `python build.py` na raiz do kit. O script gera `contexto.html` e `dist/lume.html`. Abra os dois no navegador. O guia técnico específico do frasco fica em `guia.html`.

## Ligar uma reserva ao produto

Carregue `eventos.js` e crie uma única instância por fluxo. O exemplo usa a API do Lume no documento do mascote. No seu aplicativo, substitua `reservar` pela operação de reserva e confira o contrato da resposta. Para outro personagem, altere a função que recebe o estado e chama o desenho correspondente.

```js
const lume = document.querySelector('#lume-demo').lume;
const estados = { idle: 'idle', pending: 'working', success: 'done', issue: 'blocked' };
const reacao = criarReacao(estado => lume.setState(estados[estado]));

async function confirmar(horario) {
  const terminar = reacao.iniciar();
  try {
    const resposta = await reservar(horario);
    terminar(resposta.confirmada ? 'success' : 'issue');
  } catch {
    terminar('issue');
  }
}

function aoSairDaReserva() {
  reacao.cancelar();
}
```

A função de conclusão vale uma vez e só para o pedido atual. Cancelar a reação invalida a animação pendente. O cancelamento de uma reserva no servidor depende da API do salão. Mantenha a confirmação textual e o tratamento de falhas no próprio produto.

## Instrução reutilizável para criação

> Leia o roteiro e observe a arte anexada. Identifique o papel do personagem, o material, os apoios e as partes que podem se mover. Proponha duas ações que comuniquem o evento por meio dessas características. Escolha a mais legível no tamanho de uso e explique a escolha. Especifique pose inicial, gesto, duração, interrupção e pose final com movimento reduzido. Implemente uma cena interativa com controles para simular o evento e interrompê-lo. Preserve a identidade da arte e teste a leitura em tamanho real. Registre as escolhas que dependem de validação do produto.
