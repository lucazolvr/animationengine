const fields = [
  ['name','Nome do mascote','Ex. Pipa'],
  ['role','Onde ele ajuda?','Ex. Entrega de cartas'],
  ['body','O que pode se mover?','Ex. A pata segura a carta e os olhos acompanham o envelope.'],
  ['personality','Como ele se comporta?','Ex. Cuidadosa, com movimentos rápidos e precisos.'],
  ['event','Qual evento dispara a cena?','Ex. O sistema confirmou a entrega.'],
  ['message','O que a pessoa deve entender?','Ex. A carta chegou ao destino.'],
  ['action','Qual gesto comunica isso?','Ex. O envelope entra na caixa e a Pipa sorri.'],
  ['still','Qual é a pose com movimento reduzido?','Ex. Pipa sorrindo e bandeira da caixa erguida.'],
  ['timing','Duração e repetição','Ex. 1,6 segundo, uma vez.'],
  ['exit','O que encerra ou interrompe a cena?','Ex. Manter o sorriso até o próximo envio.']
];
let mode = 'success';
const cards = new Map();
function play(character, next) {
  const card = cards.get(character.id);
  const [event,title,description] = character.scenes[next];
  card.querySelector('h3').textContent = title;
  card.querySelector('p').textContent = description;
  card.querySelector('button').setAttribute('aria-label', 'Repetir a cena de '+character.name+' · '+event);
  for (const animation of card.getAnimations({subtree:true})) animation.cancel();
  delete card.dataset.mode;
  void card.offsetWidth;
  card.dataset.mode = next;
}
function choose(next) {
  mode = next;
  for (const button of document.querySelectorAll('.modes button')) {
    button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
  }
  characters.forEach(character=>play(character,mode));
}
for (const character of characters) {
  const card=document.getElementById(character.id);
  cards.set(character.id,card);
  const button=document.createElement('button');
  button.addEventListener('click',()=>play(character,mode));
  card.querySelector('.stage').append(button);
  const meta=document.createElement('div');
  meta.className='meta';
  const name=document.createElement('strong');
  name.textContent=character.name;
  const role=document.createElement('span');
  role.textContent=character.role;
  meta.append(name,role);
  card.append(meta,document.createElement('h3'),document.createElement('p'));
}
document.querySelectorAll('.modes button').forEach(button=>button.addEventListener('click',()=>choose(button.dataset.mode)));
document.getElementById('replay').addEventListener('click',()=>choose(mode));
choose(mode);

const form=document.getElementById('editor');
const statusLine=document.getElementById('status');
let dirty=false;
for (const [key,title,example] of fields) {
  const label=document.createElement('label');
  label.textContent=title;
  const field=document.createElement(key==='name'||key==='role'?'input':'textarea');
  if(field.tagName==='TEXTAREA') field.rows=3;
  field.name=key;
  field.placeholder=example;
  field.required=true;
  label.append(field);
  form.querySelector('.fields').append(label);
}
form.addEventListener('input',e=>{
  dirty=true;
  statusLine.textContent='';
  e.target.setCustomValidity('');
});
document.getElementById('fill').addEventListener('click',()=>{
  if (dirty && !confirm('Substituir as alterações feitas nesta ficha?')) return;
  const selected=characters.find(c=>c.id===document.getElementById('source').value);
  let sheet={};
  if (selected) {
    const [event,message,action,still]=selected.scenes[mode];
    const durations={lume:[4.9,1.2,1],pingo:[4.23,1.3,1.08],pipa:[4.2,1.6,1.8]};
    const seconds=durations[selected.id][['pending','success','issue'].indexOf(mode)];
    const timing=seconds.toLocaleString('pt-BR')+' s no total. '+(mode==='pending'?'Três ciclos e depois pausa.':'Uma execução.');
    const exit=mode==='pending'?'Interromper assim que chegar uma resposta válida e mostrar o resultado.':'Sustentar a pose final até o próximo evento válido.';
    sheet={...selected,event,message,action,still,timing,exit};
  }
  for(const [key] of fields) {
    const field=form.elements.namedItem(key);
    field.value=sheet[key]||'';
    field.setCustomValidity('');
  }
  dirty=false;
  statusLine.textContent=selected?'Ficha carregada · '+sheet.message:'Ficha em branco.';
  form.elements.namedItem('name').focus({preventScroll:true});
});
form.addEventListener('submit',event=>{
  event.preventDefault();
  let markdown='# Roteiro de animação\n';
  for (const [key,title] of fields) {
    const field=form.elements.namedItem(key);
    const value=field.value.trim();
    if(!value) {
      field.setCustomValidity('Preencha este campo.');
      field.reportValidity();
      return;
    }
    markdown+='\n## '+title+'\n\n'+value+'\n';
  }
  markdown+='\n## Revisão\n\n- [ ] O evento pertence à solicitação atual.\n- [ ] O gesto é legível em 40 e 240 px.\n- [ ] A mensagem permanece clara com movimento reduzido.\n- [ ] O próximo evento interrompe o anterior.\n';
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([markdown],{type:'text/markdown;charset=utf-8'}));
  link.download='roteiro-'+form.elements.namedItem('name').value.trim().replace(/[^a-zA-Z0-9_-]+/g,'-')+'.md';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
  statusLine.textContent='Roteiro gerado. Você pode editar a ficha para a próxima cena.';
  dirty=false;
});
