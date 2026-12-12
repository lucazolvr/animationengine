// Cada personagem tem um corpo, um papel no produto e três respostas a eventos reais.
const characters = [
  {
    id: 'lume', name: 'Lume', role: 'Agenda do salão',
    body: 'Frasco de vidro com tampa fixa, olhar móvel e reflexos de esmalte.',
    personality: 'Atencioso e preciso. Acompanha os horários com os olhos.',
    scenes: {
      pending: ['Consulta de horários iniciada', 'Consultando a agenda', 'Os olhos percorrem os horários enquanto o marcador muda de linha.', 'Agenda aberta com as duas linhas visíveis.'],
      success: ['Reserva confirmada pelo salão', 'Horário reservado', 'Lume olha para o horário e uma pincelada de esmalte desenha o visto.', 'Visto rosa completo sobre a agenda.'],
      issue: ['O horário foi ocupado antes da confirmação', 'Escolha outro horário', 'O primeiro horário é riscado. Lume olha para a alternativa logo abaixo.', 'Primeira linha riscada e segunda destacada.']
    }
  },
  {
    id: 'pingo', name: 'Pingo', role: 'Cuidado com plantas',
    body: 'Vaso apoiado no chão. As folhas giram na junção com o caule.',
    personality: 'Calmo e orgânico. Cada folha responde no seu próprio ritmo.',
    scenes: {
      pending: ['Rega iniciada', 'Regando a planta', 'As gotas caem em sequência. Uma folha cede com o peso da água.', 'Gota suspensa sobre uma folha.'],
      success: ['Rega registrada', 'Rega concluída', 'O caule se estende, as folhas se abrem em sequência e aparece uma flor.', 'Flor aberta e folhas erguidas.'],
      issue: ['Sensor indica pouca água no reservatório', 'Reponha a água', 'A última gota desaparece e as folhas perdem sustentação.', 'Folhas caídas sobre a borda do vaso.']
    }
  },
  {
    id: 'pipa', name: 'Pipa', role: 'Entrega de cartas',
    body: 'Raposa com bolsa de carteiro. A pata segura a carta e os olhos acompanham o envelope.',
    personality: 'Ágil na entrega, cuidadosa quando precisa devolver a carta.',
    scenes: {
      pending: ['Envio iniciado', 'Enviando a carta', 'A carta se ergue e a Pipa olha em direção à caixa de correio.', 'Envelope na pata e caixa de correio à direita.'],
      success: ['Entrega confirmada', 'Carta entregue', 'O envelope entra na caixa e a Pipa fecha os olhos num sorriso.', 'Caixa de correio com a bandeira erguida e Pipa sorrindo.'],
      issue: ['Falha na entrega', 'Carta devolvida', 'O envelope volta para a Pipa, que olha para a carta com surpresa.', 'Envelope de volta à pata e boca surpresa.']
    }
  }
];
