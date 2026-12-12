  // Each row is [time %, horizontal, vertical, angle, scale, opacity].
const recipes={
    'Pulo com pouso':[[12,0,8,-3,96],[19,0,0,1,100],[35,0,-48,4,102],[51,0,0,-1],[57,0,6,-2,97],[67,0,-8,1],[76,0,0,0,100]],
    'Aceno':[[10,0,0,-8],[24,0,0,42],[35,0,0,23],[47,0,0,56],[60,0,0,27],[71,0,0,48],[87,0,0,-3]],
    'Procurar':[[11,2,1,2],[26,-10,-1,-9],[45,-10,-1,-9],[59,11,-1,11],[76,11,-1,11],[89,-1,0,-2]],
    'Concordar':[[9,0,-4,-1],[20,0,9,5],[32,0,-3,0],[43,0,7,4],[57,0,-2,-1],[73,0,0,0]],
    'Recusar':[[12,-10,0,-7],[25,10,0,7],[39,-10,0,-7],[51,8,0,5],[64,-4,0,-2],[80,0,0,0]],
    'Abrir e fechar':[[12,0,0,-6,94],[31,0,0,36,110],[44,0,0,28,103],[67,0,0,31,106],[87,0,0,-4,98]],
    'Revelar objeto':[[5,0,16,-8,76,0],[24,0,-5,4,108,100],[37,0,0,0,100,100],[76,0,0,0,100,100],[93,0,10,-3,90,0]],
    'Lançar em arco':[[12,-9,4,-10,96],[29,56,-41,12,101],[43,119,-62,25,97],[58,182,-35,43,92],[69,210,-2,50,80,0],[85,0,0,0,80,0]],
    'Balanço suave':[[16,0,-3,-9],[42,0,1,8],[63,0,-1,-5],[82,0,0,3]],
    'Sinal de atenção':[[13,0,2,0,94],[25,0,-4,0,114],[38,0,0,0,100],[54,0,-2,0,109],[70,0,0,0,100]],
    'Chegar e frear':[[9,-18,3,-5,96],[22,-21,4,-6,95],[42,47,-14,7,104],[54,79,4,10,96],[63,71,-2,-4],[72,60,1,3],[89,-4,0,-1]],
    'Giro de destaque':[[12,0,4,-9,96],[28,0,-14,7,103],[44,0,-9,-4,101],[76,0,0,0,100]],
    'Virar de lado':[[10,0,0,-3],[36,0,-9,5],[56,0,-2,-2],[84,0,0,0]],
    'Aproximar':[[14,0,4,1,96],[35,0,-15,-4,116],[48,0,-10,2,110],[79,0,-10,1,110],[91,0,2,-1,98]],
    'Respirar':[[19,0,-4,-1,102],[43,0,1,1,99],[69,0,-4,0,102],[92,0,1,0,99]],
    'Surpresa':[[9,0,6,1,94],[24,0,-27,-7,108],[33,0,4,3,95],[46,0,-5,-1,102],[72,0,0,0]],
    'Sair':[[12,-6,4,-5,98],[60,120,-14,9,102,100],[79,199,0,6,74,0],[95,0,0,0,100,0]]
};
// A suggestion combines intent, the character's actual capabilities and an optional prop.
// Matching uses local terms only. An explicit template always wins.
const library=[
  ['explorar','Explorar','mapa|procur|explor|busca|consult|rota|viagem','Procurar','curious','off','shine','Revelar objeto'],
  ['entregar','Entregar','entreg|envi|cart[ao]|pacote|mensagem','Concordar','happy','nod','wind','Lançar em arco'],
  ['cuidar','Cuidar','jardim|jardin|regar|plant|agua|cultiv|gota','Balanço suave','curious','off','water','Revelar objeto'],
  ['partir','Partir','partir|frear|movimento|transport|estrada','Chegar e frear','surprise','off','dust'],
  ['confirmar','Confirmar','confirm|sucesso|conclu|reserva|meta|aprov|feito','Concordar','happy','jump','shine','Revelar objeto'],
  ['celebrar','Celebrar','celebr|festival|festa|comemor|vitoria','Aceno','happy','jump','fireworks'],
  ['corrigir','Tentar de novo','erro|falh|ocupado|indisponivel|negad','Recusar','sad','recoil','off'],
  ['esperar','Aguardar','esper|aguard|carreg|pens','Respirar','thinking','off','off'],
  ['mostrar','Apresentar','mostr|abrir|revel|cheg|saud|inicio','Aproximar','curious','off','shine','Revelar objeto']
];
function suggest(input={}){
  const terms=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const fields=[input.event,input.context,input.objects,input.skills].map(terms);
  return library.map(([id,name,pattern,movement,mood,body,fx,object])=>{
    const hit=fields.findIndex(s=>new RegExp(pattern).test(s));
    return {id,name,movement,mood,body,fx,object,score:hit<0?0:4-hit};
  }).sort((a,b)=>b.score-a.score);
}
function movementTrack(recipe,options={}){
  if(!Object.hasOwn(recipes,recipe))throw Error('Movimento desconhecido.');
  const {hidden=false,intensity=1,mirror=false,delay=0}=options;
  if(!bounded(intensity,0,2)||!bounded(delay,0,.8))throw Error('Intensidade ou atraso inválido.');
  const begin={t:0,...basePose(),alpha:hidden?0:100};
  const k=mirror?-intensity:intensity;
  const keys=recipes[recipe].map(([t,x=0,y=0,angle=0,scale=100,alpha=100])=>({
    t:Math.round((delay+t/100*(1-delay))*1000)/1000,x:x*k,y:y*intensity,angle:angle*k,
    scale:100+(scale-100)*intensity,alpha,...(recipe==='Virar de lado'?{sx:t===36?8:100}:{})
  }));
  return [begin,...(delay?[{...begin,t:delay}]:[]),...keys,{...begin,t:1}];
}
function compose(p,brief={}){
  const choices=suggest({context:p.role,...brief});
  const idea=brief.template?choices.find(a=>a.id===brief.template):choices[0];
  if(!idea)throw Error('Modelo desconhecido.');
  const name=String(brief.event||idea.name).trim();
  const target=brief.target||'animal',prop=brief.prop;
  const valid=id=>/^part(0|[1-9]\d*)$/.test(id)&&p.layers[+id.slice(4)];
  if((target!=='animal'&&!valid(target))||(prop&&(!valid(prop)||prop===target)))throw Error('Confira a parte e o objeto.');
  const tracks={};
  const intensity=brief.intensity??(/calm|suave|timid/i.test(brief.personality)?.62:1);
  tracks[target]=movementTrack(brief.movement||idea.movement,{intensity,mirror:!!brief.mirror});
  if(prop)tracks[prop]=movementTrack(brief.propMovement||idea.object||'Revelar objeto',
    {delay:.12,hidden:!!valid(prop).hidden});
  if(p.gaze&&p.gaze!==target&&p.gaze!==prop){
    const sign=brief.mirror?-1:1;
    tracks[p.gaze]=[[0,0,0],[.07,sign*7,-3],[.24,sign*6,-2],[.48,idea.id==='explorar'?-7*sign:0,3],[.82,0,0],[1,0,0]]
      .map(([t,x,y])=>({...basePose(),t,x,y}));
  }
  let n=1;
  while(p.custom.some(c=>c.action==='auto-'+n))n++;
  const clip={name,action:'auto-'+n,duration:brief.duration??2.4,mood:brief.mood||idea.mood,
    look:brief.look||'cursor',tracks,pivots:{},markers:[{name:'Ação',t:.32}],
    motion:{body:idea.body,fx:idea.fx,...brief.motion}};
  // A test project validates references, limits and numerical channels without mutating the input.
  const test={...p,clips:[clip],events:[{name,action:clip.action}],tap:-1,machine:undefined,custom:[clip]};
  validateProject(test);
  return clip;
}
