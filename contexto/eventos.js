// Uma instância por tarefa independente. O produto decide quais eventos são válidos.
function criarReacao(mostrar) {
  let atual = 0;
  return {
    iniciar() {
      const pedido = ++atual;
      mostrar('pending');
      return function concluir(resultado) {
        if (pedido !== atual) return false;
        if (!['success', 'issue'].includes(resultado)) {
          throw new Error('Resultado desconhecido');
        }
        atual++;
        mostrar(resultado);
        return true;
      };
    },
    cancelar() {
      atual++;
      mostrar('idle');
    }
  };
}
