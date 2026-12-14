'use strict';
const $=id=>document.getElementById(id);
const make=(tag,text,cls)=>{
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
};
const icon=id=>'<svg class="ic" aria-hidden="true"><use href="#i-'+id+'"/></svg>';
for(const btn of document.querySelectorAll('[data-i]'))btn.insertAdjacentHTML('afterbegin',icon(btn.dataset.i));
const button=(title,action,cls)=>{
  const node=make('button',title,cls);
  node.type='button';node.onclick=action;
  return node;
};
const clone=obj=>JSON.parse(JSON.stringify(obj));
const seconds=n=>n.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' s';
const gestures={
  fox:[['wave','Acenar',2.4],['listen','Escutar',2.7],['laugh','Rir',2.2],['stamp','Selar carta',2.8],['send','Entregar carta',4],['return','Carta devolvida',4.5],['celebrate','Comemorar',2.3]],
  lume:[['schedule','Ver agenda',3],['paint','Esmaltar',3.9],['confirmed','Confirmar horário',3],['conflict','Horário ocupado',2.8],['wink','Piscar',1.6],['celebrate','Comemorar',2]],
  custom:[['bow','Inclinar',1.7],['float','Flutuar',2.6],['entry','Entrar',2.3],['celebrate','Comemorar',2.2]]
};
let overrides={};
const clipFrom=([action,name,duration])=>({action,name,duration,mood:'free',look:'cursor'});
function newProject(kind,name,role,layers=[]){
  const actions=gestures[kind].map(clipFrom);
  const indexes=kind==='fox'?[0,3,4,6]:kind==='lume'?[0,1,2,5]:[2,1,0];
  const triggers=kind==='fox'?[['Nova mensagem',3],['Envio feito',4],['Falha na entrega',5]]:
    kind==='lume'?[['Consultar agenda',0],['Reserva feita',2],['Horário ocupado',3]]:
    [['Boas-vindas',2],['Aguardando',1],['Tudo certo',3]];
  const events=triggers.map(([name,i])=>({name,action:actions[i].action,shot:clone(actions[i])}));
  return {version:1,kind,name,role,layers,custom:[],events,tap:-1,startIdle:false,gaze:'',clips:indexes.map(i=>clone(actions[i])),loop:false,speed:1};
}
const projects=[newProject('fox','Pipa','Raposinha dos correios'),newProject('lume','Lume','Assistente do salão'),JSON.parse($('pingo').textContent)];
const artFor=p=>p.kind==='custom'?'':$(p.kind+'Art').innerHTML;
const stage=$('stage'),modal=$('modal'),content=$('dialogContent');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let project,player,selected,active,playing=false,elapsed=0,previous=0,preview=null,noticeTimer,cleanup,editFrame;
const duration=()=>project.clips.reduce((sum,c)=>sum+c.duration,0);
const startOf=index=>project.clips.slice(0,index).reduce((sum,c)=>sum+c.duration,0);
function message(text){
  clearTimeout(noticeTimer);$('notice').textContent=text;
  noticeTimer=setTimeout(()=>$('notice').textContent='',2800);
}
function showDialog(title,large=false){
  $('title').textContent=title;
  content.replaceChildren();
  modal.classList.toggle('large',large);
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
$('close').onclick=()=>modal.close();
modal.onclose=()=>{cancelAnimationFrame(editFrame);cleanup?.();cleanup=null;content.replaceChildren();previous=0};
function paintPlay(){
  $('play').innerHTML=icon(playing?'pause':'play')+(playing?'Pausar':'Reproduzir');
}
function stop(){
  playing=false;preview=null;overrides={};paintPlay();
}
function tryShot(shot,watch=false){
  stop();
  preview={shot:clone(shot),age:0,watch};
  $('current').textContent=shot.name;
}
function shotAt(pos){
  let start=0;
  for(const [i,shot] of project.clips.entries()){
    if(pos<start+shot.duration||i===project.clips.length-1)return {i,shot,t:clamp((pos-start)/shot.duration)};
    start+=shot.duration;
  }
}
function drawTimeline(){
  const clips=$('clips');
  clips.replaceChildren();
  project.clips.forEach((shot,i)=>{
    const card=button('',()=>editClip(i),'clip');
    card.style.flexGrow=shot.duration;
    const name=make('b',shot.name);
    card.append(name,make('small',seconds(shot.duration)));
    card.insertAdjacentHTML('beforeend',icon('edit'));
    card.title='Editar '+shot.name;
    card.draggable=true;
    card.ondragstart=e=>e.dataTransfer.setData('text/plain',String(i));
    card.ondragover=e=>e.preventDefault();
    card.ondrop=e=>{
      e.preventDefault();
      const data=e.dataTransfer.getData('text/plain');
      if(/^\d+$/.test(data)&&project.clips[+data])reorder(+data,i);
    };
    clips.append(card);
  });
  $('length').textContent=project.clips.length===1?'1 cena':project.clips.length+' cenas';
  $('total').textContent=seconds(duration());
  $('seek').max=duration();
  active=-1;
  markTime();
}
function markTime(){
  const current=shotAt(elapsed);
  if(active!==current.i) {
    active=current.i;
    [...$('clips').children].forEach((el,i)=>el.classList.toggle('active',i===active));
    const card=$('clips').children[active];
    const track=$('clips');
    if(card.offsetLeft+card.offsetWidth>track.offsetLeft+track.clientWidth+track.scrollLeft||card.offsetLeft<track.offsetLeft+track.scrollLeft)
      track.scrollLeft=card.offsetLeft-track.offsetLeft;
  }
  $('time').textContent=seconds(elapsed);
  $('seek').value=elapsed;
  return current;
}
let frozen=false;
function seek(time){
  stop();elapsed=clamp(time,0,duration());frozen=true;
  const {shot,t}=markTime();
  $('current').textContent=shot.name;
  player.render(shot,t,0,true);
}
function frame(now){
  const dt=previous?Math.min((now-previous)/1000,.065):0;
  previous=now;
  if(!modal.open && !document.hidden) {
    if(preview){
      preview.age+=dt*project.speed;
      const shot=preview.shot;
      if(preview.watch&&preview.age>=shot.duration*.75)preview.age=shot.duration*.25+(preview.age-shot.duration*.75);
      player.render(shot,reduced.matches?.56:clamp(preview.age/shot.duration),dt);
      if(preview.age>=shot.duration){preview=null;frozen=false;$('current').textContent='Pronto'}
    } else if(playing){
      elapsed+=dt*project.speed;
      if(elapsed>=duration()){
        if(project.loop)elapsed%=duration();
        else {elapsed=duration();playing=false;paintPlay();frozen=true}
      }
      const {shot,t}=markTime();
      if($('current').textContent!==shot.name)$('current').textContent=shot.name;
      player.render({...shot,...overrides},reduced.matches?.56:t,dt);
    }else if(!frozen){
      player.render({action:'idle',mood:selected.mood,look:selected.look},0,dt);
    }
  }
  requestAnimationFrame(frame);
}
function pills(title,entries,current,choose){
  const group=make('div',null,'pills');
  group.setAttribute('role','group');group.setAttribute('aria-label',title);
  for(const [value,label] of entries){
    const pill=button(label,()=>{
      for(const sibling of group.children)sibling.setAttribute('aria-pressed',String(sibling===pill));
      choose(value);
    });
    pill.setAttribute('aria-pressed',String(value===current));group.append(pill);
  }
  $('controls').append(make('h3',title),group);
}
function controls(){
  const actions=gestures[project.kind].map(clipFrom).concat(project.custom);
  $('controls').replaceChildren();
  pills('Gestos',actions.map(s=>[s.action,s.name]),selected.action,id=>{
    const choice=actions.find(s=>s.action===id);
    selected=liveShot(project,clone(choice));
    selected.motion={...motionDefaults,...selected.motion};
    controls();
    tryShot(selected);
    updateEdit();
  });
  if(project.kind!=='custom'||project.gaze||project.mouth){
    pills('Expressão',Object.entries(moods),selected.mood,v=>applyFace('mood',v));
    pills('Olhar para',Object.entries(looks),selected.look,v=>applyFace('look',v));
  }else{
    $('controls').append(make('small','Em Configurar camadas, escolha os olhos para liberar expressões e direção do olhar.'));
  }
  extraPanel();
  updateEdit();
}
function updateEdit(){
  $('changeGesture')?.remove();
  if(!selected.tracks)return;
  const edit=button('Editar gesto selecionado',()=>poseEditor(selected),'wide');
  edit.id='changeGesture';$('controls').append(edit);
}
function drawEvents(){
  $('events').replaceChildren();
  project.events.forEach((event,i)=>{
    const b=button(event.name,()=>{
      const shot=reaction(project,i);
      tryShot(liveShot(project,shot),shot.action==='schedule');$('current').textContent=event.name+' · '+shot.name;
    });
    b.title=event.name+' → '+reaction(project,i).name;
    $('events').append(b);
  });
}
$('configure').onclick=()=>{
  showDialog('Configurar interações');
  content.innerHTML=`<form><p>Associe o que acontece no seu produto a um gesto. Teste os eventos no palco ou dispare pelo nome no HTML exportado.</p>
    <div id="bindings"></div><button type="button" id="append">+ Novo evento</button>
    <label>Ao tocar no HTML exportado<select id="tap"></select></label>
    <label class="check"><input id="startIdle" type="checkbox"> Esperar um evento antes de iniciar</label>
    <button class="wide primary">Salvar interações</button></form>`;
  const actions=gestures[project.kind].map(clipFrom).concat(project.custom);
  const draft=clone(project.events);
  let tap=project.tap;
  $('startIdle').checked=project.startIdle;
  function taps(){
    $('tap').replaceChildren(new Option('Reproduzir a sequência','-1'),...draft.map((e,i)=>new Option(e.name,i)));
    $('tap').value=String(tap);
  }
  function rows(){
    $('bindings').replaceChildren();
    draft.forEach((ev,i)=>{
      const row=make('div',null,'inline');
      const input=make('input');input.value=ev.name;input.required=true;input.maxLength=40;
      input.setAttribute('aria-label','Evento '+(i+1));
      input.oninput=()=>{ev.name=input.value;taps()};
      const select=make('select');select.setAttribute('aria-label','Gesto '+(i+1));
      actions.forEach(a=>select.add(new Option(a.name,a.action)));
      select.value=ev.action;
      select.onchange=()=>{ev.action=select.value;delete ev.settings};
      const remove=button('',()=>{
        if(tap===i)tap=-1;else if(tap>i)tap--;
        draft.splice(i,1);rows();
      },'danger');
      remove.innerHTML=icon('trash');remove.disabled=draft.length===1;
      remove.setAttribute('aria-label','Remover evento '+(i+1));
      row.append(input,select,remove);$('bindings').append(row);
    });
    taps();$('append').disabled=draft.length>=capacity.events;
  }
  $('tap').onchange=()=>tap=+$('tap').value;
  $('append').onclick=()=>{
    draft.push({name:'',action:selected.action});rows();
    $('bindings').lastChild.firstChild.focus();
  };
  rows();
  content.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const names=draft.map(ev=>ev.name.trim());
    if(names.includes('')||new Set(names).size!==draft.length)return errorInDialog('Use um nome diferente para cada evento.');
    const events=draft.map(({action,settings},i)=>({name:names[i],action,settings,shot:gestures[project.kind].map(clipFrom).find(s=>s.action===action)||null}));
    try{validateStates({...project,events})}catch(err){return errorInDialog(err.message)}
    project.events=events;
    project.tap=tap;project.startIdle=$('startIdle').checked;
    drawEvents();modal.close();
  };
};
function switchTo(index){
  project=projects[index];stop();elapsed=0;frozen=false;
  $('actor').replaceChildren(...projects.map((obj,i)=>new Option(obj.name,i)));
  $('actor').value=String(index);
  $('description').textContent=project.role;
  document.querySelector('.preview').dataset.kind=project.kind;
  $('hint').textContent=project.kind==='custom'&&!project.gaze?'Toque para testar o gesto':'Mova o cursor ou toque no mascote';
  selected=liveShot(project,clone(project.custom[0]||clipFrom(gestures[project.kind][project.kind==='lume'?2:0])));
  selected.motion={...motionDefaults,...selected.motion};
  player=engine(stage,project,artFor(project));
  $('speed').value=project.speed;
  $('loop').setAttribute('aria-pressed',String(project.loop));
  controls();drawTimeline();drawEvents();
  $('current').textContent='Pronto';
  player.render({action:'idle'},0);
  if(!reduced.matches&&index<3)tryShot(selected);
}
$('actor').onchange=()=>switchTo(+$('actor').value);
$('add').onclick=()=>{
  project.clips.push(clone(selected));drawTimeline();
  $('clips').scrollLeft=$('clips').scrollWidth;
  message(selected.name+' entrou na sequência.');
};
$('play').onclick=()=>{
  if(playing){playing=false;frozen=true}
  else {preview=null;frozen=false;overrides={};player.clear();if(elapsed>=duration())elapsed=0;playing=true}
  paintPlay();
};
$('reset').onclick=()=>seek(0);
function stepFrame(delta){
  const index=Math.round(elapsed*60)+delta;
  seek(index/60);
  $('time').textContent='Q '+Math.round(elapsed*60);
}
$('oneBack').onclick=()=>stepFrame(-1);
$('oneNext').onclick=()=>stepFrame(1);
$('seek').oninput=e=>seek(+e.target.value);
$('speed').onchange=e=>project.speed=Number(e.target.value);
$('loop').onclick=()=>{$('loop').setAttribute('aria-pressed',String(project.loop=!project.loop))};
stage.onclick=()=>tryShot(selected);
stage.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();stage.click()}};
$('full').onclick=()=>{
  const full=document.querySelector('.preview').classList.toggle('expanded');
  $('full').innerHTML=icon(full?'close':'full');
  $('full').title=full?'Fechar prévia':'Ampliar prévia';
  $('full').setAttribute('aria-label',$('full').title);
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!modal.open&&document.querySelector('.expanded'))$('full').click();
});
function reorder(from,to){
  if(to<0||to>=project.clips.length)return;
  const list=project.clips;
  list.splice(to,0,list.splice(from,1)[0]);
  drawTimeline();seek(startOf(to));
}
function editClip(index){
  const clip=project.clips[index];
  seek(startOf(index)+clip.duration*.5);
  showDialog('Editar cena');
  content.innerHTML='<form><div class="inline"><label>Nome da cena<input id="sceneName" maxlength="55" required></label><label>Duração em segundos<input id="duration" type="number" required min="0.4" max="60" step="0.1"></label></div><div class="inline" id="settings"></div><div class="row" id="tools"></div><button class="wide primary">Salvar alterações</button></form>';
  $('sceneName').value=clip.name;$('duration').value=clip.duration;
  const draft=clone(clip);
  if(project.kind!=='custom'||project.gaze||project.mouth)for(const [title,key,items] of [['Humor','mood',moods],['Olhar para','look',looks]]){
    const label=make('label',title),select=make('select');
    for(const [value,name] of Object.entries(items))select.add(new Option(name,value));
    select.value=draft[key];select.onchange=()=>draft[key]=select.value;label.append(select);$('settings').append(label);
  }
  const mix=make('div');$('tools').before(mix);fieldsForMotion(mix,draft,()=>{});
  const operation=(label,fn,disabled=false)=>{
    const b=button(label,()=>{modal.close();fn()});b.disabled=disabled;$('tools').append(b);return b;
  };
  operation('Antes',()=>reorder(index,index-1),!index);
  operation('Depois',()=>reorder(index,index+1),index===project.clips.length-1);
  operation('Duplicar',()=>{project.clips.splice(index+1,0,clone(clip));drawTimeline();seek(startOf(index+1))});
  operation('Excluir',()=>{project.clips.splice(index,1);elapsed=0;drawTimeline();seek(0)},project.clips.length===1).className='danger';
  content.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    draft.name=$('sceneName').value.trim()||clip.name;draft.duration=Number($('duration').value);
    project.clips[index]=draft;modal.close();elapsed=0;drawTimeline();seek(startOf(index));
  };
}
function download(filename,contents,type){
  const link=make('a');
  link.href=URL.createObjectURL(new Blob([contents],{type}));link.download=filename;
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
}
$('help').onclick=()=>{
  showDialog('Como animar');
  content.innerHTML='<p><b>Combine cinco controles.</b> Escolha o gesto da cena, a expressão, a direção do olhar, o impulso do corpo e o efeito. Os botões de reprodução ao lado de Corpo e Efeito disparam só aquele movimento. As escolhas valem para os próximos eventos e para as cenas que você adicionar. Para mudar uma cena existente, clique nela.</p><p><b>Experimente.</b> Selecione Pipa ou Lume, combine um gesto com um humor e mude a direção do olhar. Para explorar um mascote em camadas, selecione Pingo e clique em Editar gesto selecionado. Toque no palco para repetir.</p><p><b>Monte a história.</b> Adicione gestos à sequência. Clique em cada cena para definir duração, mudar a ordem ou excluir. Arraste o marcador para examinar uma pose.</p><p><b>Use sua arte.</b> Importe uma ilustração ou várias camadas alinhadas. Em Criar gesto, escolha uma parte e um movimento pronto. Clique em Gerar poses e ajuste os pontos no tempo. Você também pode carregar um vídeo local para comparar o ritmo.</p><p><b>Teste reações.</b> Use o lápis junto aos eventos para associar uma situação a um gesto e definir o que acontece ao tocar na animação exportada. No HTML, use <code>window.mascote.evento(\'Reserva feita\')</code> para disparar um evento do Lume.</p><p><b>Guarde o trabalho.</b> Exporte o projeto para editar depois ou baixe a animação interativa em HTML. Os rascunhos desta aba ficam em memória até você recarregar.</p><a href="contexto.html#ficha" target="_blank" rel="noopener">Roteiro por contexto</a>';
};
function errorInDialog(text){
  content.querySelector('.error')?.remove();content.append(make('p',text,'error'));
}
async function imageSource(file){
  const bitmap=await createImageBitmap(file);
  const canvas=make('canvas');
  const ratio=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
  canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  // A transparent full-canvas layer may have its eye or mouth far from the image centre.
  const w=canvas.width,h=canvas.height,scale=320/Math.max(w,h);
  const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data;
  let l=w,r=-1,top=h,bottom=-1;
  for(let k=3;k<pixels.length;k+=4)if(pixels[k]>20){
    const pos=k>>2,x=pos%w,y=Math.floor(pos/w);
    if(x<l)l=x;if(x>r)r=x;if(y<top)top=y;if(y>bottom)bottom=y;
  }
  return {src:canvas.toDataURL('image/png'),
    px:r<0?320:Math.round(320+(l+r+1-w)*scale/2),
    py:r<0?215:Math.round(215+(top+bottom+1-h)*scale/2)};
}
$('import').onclick=()=>{
  showDialog('Importar mascote');
  content.innerHTML='<p>Use um SVG simples com até 128 grupos nomeados no nível principal. Ou escolha até 10 imagens PNG, WebP ou JPG, alinhadas numa tela do mesmo tamanho.</p><form><label>Nome<input required maxlength="35" id="person" placeholder="Ex. Pingo"></label><label>O que ele faz?<input id="role" maxlength="85" placeholder="Ex. Guia de jardinagem"></label><label>Imagens, de trás para a frente<input type="file" required accept="image/png,image/webp,image/jpeg,image/svg+xml,.svg" multiple id="file"></label><div id="layers"></div><small>Uma arte única se move como um todo. As imagens são processadas neste navegador.</small><button class="primary wide">Usar mascote</button></form>';
  let files=[];
  function listLayers(){
    $('layers').replaceChildren();
    files.forEach((file,i)=>{
      const line=make('div',null,'row');
      const label=make('label','Oculta em repouso','check');
      const hidden=make('input');hidden.type='checkbox';hidden.checked=!!file.hiddenAtRest;
      hidden.onchange=()=>file.hiddenAtRest=hidden.checked;label.prepend(hidden);
      if(/\.svg$/i.test(file.name))label.style.display='none';
      const text=make('small',(i+1)+'. '+file.name);text.style.overflowWrap='anywhere';
      line.append(text,label);
      if(i>0)line.append(button('Subir',()=>{files.splice(i-1,0,files.splice(i,1)[0]);listLayers()}));
      $('layers').append(line);
    });
  }
  $('file').onchange=e=>{
    files=Array.from(e.target.files);
    if(!$('person').value&&files.length)$('person').value=files[0].name.replace(/\.[^.]+$/,'').slice(0,35);
    listLayers();
  };
  content.querySelector('form').onsubmit=async e=>{
    e.preventDefault();
    if(files.length>10||!files.length)return errorInDialog('Selecione de uma a dez imagens.');
    const submit=e.target.querySelector('button.primary');
    const name=$('person').value.trim()||'Personagem',role=$('role').value.trim()||'Mascote importado';
    submit.disabled=true;
    try{
      if(files.some(f=>/\.svg$/i.test(f.name)||f.type==='image/svg+xml')){
        if(files.length!==1)return errorInDialog('Escolha apenas um SVG com as partes agrupadas.');
        const vector=await files[0].text();
        const {pieces}=readVector(vector);
        const layers=pieces.map(part=>({name:part.name,px:320,py:215}));
        const obj=newProject('custom',name,role,layers);
        obj.vector=vector;
        if(!modal.open||!submit.isConnected)return;
        projects.push(obj);modal.close();switchTo(projects.length-1);
        layers.forEach((layer,i)=>{
          const box=stage.querySelector('#part'+i).getBBox();
          if(box.width&&box.height){
            layer.px=Math.round(box.x+box.width/2);layer.py=Math.round(box.y+box.height/2);
            player.parts['part'+i]=[layer.name,layer.px,layer.py];
          }
        });
        return;
      }
      const layers=[];
      for(const file of files){
        const {src,px,py}=await imageSource(file);
        layers.push({name:file.name.replace(/\.[^.]+$/,'').slice(0,55),src,px,py,hidden:!!file.hiddenAtRest});
      }
      if(!modal.open||!submit.isConnected)return;
      projects.push(newProject('custom',name,role,layers));modal.close();switchTo(projects.length-1);
    }catch{if(submit.isConnected)errorInDialog('Confira os arquivos. Para SVG, use até 128 grupos, atributos de apresentação e formas vetoriais sem CSS, scripts ou imagens externas.')}
    finally{submit.disabled=false}
  };
};
function poseEditor(existing){
  stop();frozen=true;
  cleanup=()=>{frozen=false;if(!preview)$('current').textContent='Pronto'};
  showDialog(existing?'Editar gesto':'Criar gesto',true);
  content.innerHTML=`<form id="gestureForm">
    <div class="inline"><label>Nome do gesto<input id="gestureName" placeholder="Ex. Ouvir um recado" maxlength="55" required></label>
    <label>Duração em segundos<input type="number" id="seconds" min="0.4" step=".1" max="60" required></label></div>
    <div class="posegrid"><div>
      <div class="rig" id="rig"></div>
      <label>Instante · <output id="poseTime"></output></label>
      <div class="row"><button type="button" id="test" aria-label="Testar gesto">${icon('play')}</button><input type="range" min="0" max="100" step="0.001" value="50" id="at" aria-label="Instante"></div>
      <div class="keys" id="keys"></div>
      <small>Escolha um instante e arraste a parte selecionada no palco. Os ajustes criam uma pose nesse instante. Se a parte estiver oculta, aumente a opacidade.</small>
      <details class="reference"><summary>Estudar um vídeo de referência</summary>
        <small>O vídeo fica neste navegador. Marque o início e o fim para usar a duração e comparar as poses.</small>
        <input id="refFile" type="file" accept="video/*" aria-label="Vídeo de referência">
        <div id="refPanel" hidden>
          <video controls muted playsinline id="refVideo"></video>
          <div class="row"><button type="button" id="backFrame" aria-label="Quadro anterior">−1</button><button type="button" id="nextFrame" aria-label="Próximo quadro">+1</button>
          <select id="refFPS" aria-label="Quadros por segundo"><option>24</option><option>25</option><option>30</option><option>50</option><option selected>60</option></select><small>fps</small><small id="frameNumber"></small></div>
          <div class="inline"><label>Início (s)<input type="number" min="0" step="any" id="from"><button type="button" id="markIn">Marcar início</button></label>
          <label>Fim (s)<input type="number" min="0" step="any" id="to"><button type="button" id="markOut">Marcar fim</button></label></div>
          <div class="row"><button type="button" id="useRange">Usar duração</button><button type="button" id="analyze">Analisar ritmo</button></div>
          <canvas id="waveform" hidden width="580" height="62" aria-label="Variação visual ao longo do trecho"></canvas>
          <small id="pace"></small>
          <label class="check"><input type="checkbox" id="usePace">Usar o ritmo ao gerar poses</label>
        </div>
      </details>
    </div><div>
      <label>Parte animada<select id="part"></select></label>
      <div class="recipebox">
        <label>Movimento pronto<select id="recipe"></select></label>
        <div class="inline"><label>Intensidade<select id="amount"><option value=".55">Leve</option><option value="1" selected>Normal</option><option value="1.4">Forte</option></select></label>
        <label>Atraso<select id="delay"><option value="0">0%</option><option value="6">6%</option><option value="12">12%</option><option value="25">25%</option><option value="40">40%</option></select></label></div>
        <div class="row"><button type="button" id="generate">Gerar poses</button><button type="button" id="undoRecipe" disabled>Desfazer</button>
        <label class="check"><input type="checkbox" id="mirror">Espelhar</label></div>
      </div>
      <div id="sliders"></div>
      <details><summary>Centro de rotação</summary><div id="pivot"></div></details>
      <div class="row"><button type="button" id="resetPose">Pose inicial</button><button type="button" id="removePose">Apagar pose</button></div>
      <button id="save" class="primary wide">${existing?'Atualizar gesto':'Salvar gesto e adicionar à sequência'}</button>
    </div></div></form>`;
  const draft=existing?clone(existing):{
    action:'gesture-'+Date.now(),name:'',duration:2.4,tracks:{},pivots:{},mood:selected.mood,look:selected.look,motion:clone(selected.motion)
  };
  $('gestureName').value=draft.name;
  $('gestureName').placeholder=project.kind==='fox'?'Ex. Farejar uma encomenda':project.kind==='lume'?'Ex. Mostrar uma cor':'Ex. Abrir as folhas';
  $('seconds').value=draft.duration;
  const rig=$('rig'), q=engine(rig,project,artFor(project));
  // References inside the second SVG must resolve within the editable preview.
  for(const el of q.svg.querySelectorAll('[id]'))el.id='edit-'+el.id;
  for(const el of q.svg.querySelectorAll('*'))for(const a of [...el.attributes]){
    if(a.name==='href'&&a.value.startsWith('#'))el.setAttribute('href','#edit-'+a.value.slice(1));
    if(a.value.startsWith('url(#'))el.setAttribute(a.name,a.value.replace('url(#','url(#edit-'));
  }
  const parts=q.parts;
  for(const [key,[name]] of Object.entries(parts))$('part').add(new Option(name,key));
  let key=Object.keys(draft.tracks)[0]||'animal';
  $('part').value=key;
  const position=()=>+($('at').value/100).toFixed(5);
  const start=()=>['sample','book','brush'].includes(key)?{...basePose(),x:472,y:213,alpha:0}:
    {...basePose(),sx:100,sy:100,reveal:project.layers[+key.slice(4)]?.reveal??100,alpha:key.startsWith('part')&&project.layers[+key.slice(4)]?.hidden?0:100};
  const points=()=>draft.tracks[key]||[{...start(),t:0},{...start(),t:1}];
  const current=()=>interpolate(points(),position());
  const sliders={};
  const fields=[['x','Horizontal',-420,420],['y','Vertical',-340,340],['angle','Giro',-360,360],['scale','Escala',5,250],['alpha','Opacidade',0,100],['sx','Largura',-150,200],['sy','Altura',2,200],['reveal','Revelar',0,100],['px','Eixo X',0,640],['py','Eixo Y',0,430]];
  const pivot=()=>draft.pivots[key]||parts[key].slice(1);
  const undoByPart={};
  for(const name of Object.keys(recipes))$('recipe').add(new Option(name,name));
  $('generate').onclick=()=>{
    halt();
    const initial=start(),amt=Number($('amount').value),side=$('mirror').checked?-1:1;
    const delay=Number($('delay').value);
    const name=$('recipe').value;
    // Match the fastest interval to the measured peak. Preserve room for a lead-in and a landing.
    let peak=.5,fastest=0,prev=[0,0,0,0,100,100];
    for(const [t,x,y,a,z=100,alpha=100] of recipes[name]){
      const speed=Math.hypot(x-prev[1],y-prev[2],a-prev[3],z-prev[4],(alpha-prev[5])*.25)/(t-prev[0]);
      if(speed>fastest){peak=(prev[0]+t)/200;fastest=speed}
      prev=[t,x,y,a,z,alpha];
    }
    const warp=t=>{
      if(!rhythm||!$('usePace').checked)return t;
      const v=t/100;
      const target=clamp(rhythm,peak*.48,1-(1-peak)*.48);
      return 100*(v<peak?v*target/peak:target+(v-peak)*(1-target)/(1-peak));
    };
    const sequence=recipes[name].map(([t,x=0,y=0,angle=0,scale=100,alpha=100])=>({
      t:Math.round(delay+warp(t)*(1-delay/100))/100,
      x:initial.x+Math.round(x*amt*side),y:initial.y+Math.round(y*amt),
      ...(name==='Virar de lado'?{sx:t===36?8:100}:{}),angle:Math.round(angle*side*amt),scale:Math.round(100+(scale-100)*amt),alpha
    }));
    undoByPart[key]=draft.tracks[key]||null;
    draft.tracks[key]=[{...initial,t:0},...(delay?[{...initial,t:delay/100}]:[]),...sequence,{...initial,t:1}];
    if(!$('gestureName').value)$('gestureName').value=(name+' · '+parts[key][0]).slice(0,55);
    $('at').value=sequence[1].t*100;display();
    if(!reduced.matches)$('test').click();
  };
  $('undoRecipe').onclick=()=>{
    halt();
    if(undoByPart[key])draft.tracks[key]=undoByPart[key];else delete draft.tracks[key];
    delete undoByPart[key];display();
  };
  let refURL,refStart=0,refEnd=0;
  const ref=$('refVideo'),oldCleanup=cleanup;
  cleanup=()=>{oldCleanup();ref.ontimeupdate=ref.onerror=ref.onloadedmetadata=null;ref.pause();if(refURL)URL.revokeObjectURL(refURL)};
  function refFrame(){if(!ref.isConnected)return;
    $('frameNumber').textContent=ref.currentTime.toFixed(3).replace('.',',')+' s · quadro '+Math.round(ref.currentTime*+$('refFPS').value);
  }
  function syncReference(phase){
    if(ref.readyState>0&&refEnd>refStart){
      ref.currentTime=Math.min(ref.duration,refStart+(refEnd-refStart)*phase);
      refFrame();
    }
  }
  $('refFile').onchange=e=>{
    const file=e.target.files[0];if(!file)return;
    resetRhythm();
    if(refURL)URL.revokeObjectURL(refURL);
    refURL=URL.createObjectURL(file);ref.src=refURL;
    ref.onloadedmetadata=()=>{if(!ref.isConnected)return;
      refStart=0;refEnd=ref.duration;
      $('refPanel').hidden=false;$('from').value=0;$('to').value=ref.duration.toFixed(3);
      refFrame();
    };
    ref.onerror=()=>errorInDialog('O navegador não conseguiu reproduzir este vídeo. Tente MP4 com H.264.');
  };
  ref.ontimeupdate=refFrame;$('refFPS').onchange=refFrame;
  for(const [id,sign] of [['backFrame',-1],['nextFrame',1]]){
    $(id).onclick=()=>{
      halt();ref.pause();
      ref.currentTime=clamp(ref.currentTime+sign/Number($('refFPS').value),0,ref.duration);
      refFrame();
    };
  }
  for(const [id,input] of [['markIn','from'],['markOut','to']]){
    $(id).onclick=()=>{resetRhythm();$(input).value=ref.currentTime.toFixed(3)};
  }
  let rhythm=null,scanId=0;
  function resetRhythm(){
    scanId++;rhythm=null;
    $('pace').textContent='';$('waveform').hidden=true;$('usePace').checked=false;
    $('analyze').disabled=false;
  }
  const syncRange=()=>{
    halt();ref.pause();
    const a=+$('from').value,b=+$('to').value;
    if(!Number.isFinite(a+b)||a<0||b>ref.duration+.001||b-a<.4||b-a>60){
      errorInDialog('Marque um trecho do vídeo entre 0,4 e 60 segundos.');return false;
    }
    content.querySelector('.error')?.remove();
    refStart=a;refEnd=b;
    $('seconds').value=draft.duration=Math.round((b-a)*10)/10;
    $('at').value=0;display();return true;
  };
  $('useRange').onclick=syncRange;
  for(const id of ['from','to','refFPS'])$(id).oninput=resetRhythm;
  $('analyze').onclick=async()=>{
    resetRhythm();
    if(!syncRange())return;
    const scan=scanId,range=refEnd-refStart;
    const sample=make('video');
    const canvas=make('canvas'),w=112,h=80;
    canvas.width=w;canvas.height=h;
    const context=canvas.getContext('2d',{willReadFrequently:true});
    const n=Math.min(180,Math.ceil(range*Number($('refFPS').value)));
    sample.muted=true;sample.preload='auto';
    const wait=event=>new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('tempo')),4000);
      sample['on'+event]=()=>{clearTimeout(timer);resolve()};
      sample.onerror=()=>{clearTimeout(timer);reject(Error('vídeo'))};
    });
    const valid=()=>scan===scanId&&ref.isConnected&&modal.open;
    $('analyze').disabled=true;
    const meter=$('pace');
    try{
      const ready=wait('loadeddata');sample.src=refURL;await ready;
      const energy=[];
      let last;
      for(let i=0;i<=n;i++){
        if(!valid())return;
        const target=Math.min(refStart+range*i/n,sample.duration-.001);
        if(Math.abs(sample.currentTime-target)>.0001){
          const done=wait('seeked');sample.currentTime=target;await done;
        }
        context.drawImage(sample,0,0,w,h);
        const frame=context.getImageData(0,0,w,h).data;
        if(last){
          let total=0;
          for(let k=0;k<frame.length;k+=4){
            const diff=(Math.abs(frame[k]-last[k])+Math.abs(frame[k+1]-last[k+1])+Math.abs(frame[k+2]-last[k+2]))/3;
            if(diff>8)total+=Math.min(100,diff);
          }
          energy.push(total/(w*h));
        }
        last=frame;
        if(i%6===0)meter.textContent='Analisando '+Math.round(100*i/n)+'%';
      }
      if(!valid())return;
      const radius=Math.max(1,Math.round(.055*n/range));
      const curve=energy.map((_,i)=>{
        const nearby=energy.slice(Math.max(0,i-radius),i+radius+1);
        return nearby.reduce((a,b)=>a+b,0)/nearby.length;
      });
      const max=Math.max(...curve);
      if(max<.06){meter.textContent='Movimento muito discreto. Tente outro trecho.';return}
      const peak=(curve.indexOf(max)+.5)/n;
      rhythm=clamp(peak,.16,.84);
      const plot=$('waveform'),ctx=plot.getContext('2d');
      plot.hidden=false;ctx.clearRect(0,0,plot.width,plot.height);
      curve.forEach((val,i)=>{
        const height=4+val/max*(plot.height-7);
        ctx.fillStyle=Math.abs(i/n-peak)<.02?'#e64683':'#6242da';
        ctx.fillRect(plot.width*i/n,plot.height-height,Math.max(1,plot.width/n-1),height);
      });
      meter.textContent='Maior movimento em '+seconds(refStart+peak*range)+' · '+(n+1)+' amostras. Marque um trecho sem cortes.';
      $('usePace').checked=true;
      $('at').value=Math.round(peak*100);display();
    }catch{
      if(valid())meter.textContent='Não foi possível medir este trecho. Tente um MP4 mais curto.';
    }finally{
      sample.removeAttribute('src');sample.load();if(valid())$('analyze').disabled=false;
    }
  };
  const refine=poseTools({draft,rig,position,points,
    replace(a){halt();undoByPart[key]=draft.tracks[key]||null;draft.tracks[key]=a;display()},
    seek(t){halt();$('at').value=t*100;display()}
  });
  let running=false;
  function halt(){
    cancelAnimationFrame(editFrame);running=false;
    $('test').innerHTML=icon('play');
  }
  function display(){
    const t=position();
    const pose=current();
    syncReference(t);$('undoRecipe').disabled=!Object.hasOwn(undoByPart,key);
    const [px,py]=pivot();
    for(const [k] of fields){
      sliders[k].parentElement.hidden=(k==='reveal'&&!project.layers[+key.slice(4)]?.curtain)||(['sx','sy'].includes(k)&&!key.startsWith('part'));
      const val=Math.round(k==='px'?px:k==='py'?py:(pose[k]??100));
      sliders[k].value=val;
      sliders[k].nextElementSibling.textContent=val+(['scale','alpha','sx','sy','reveal'].includes(k)?'%':k==='angle'?'°':'');
    }
    $('poseTime').textContent=seconds(t*draft.duration)+' / '+seconds(draft.duration);
    $('keys').replaceChildren();
    $('part').title=start().alpha===0?'Aumente a opacidade para revelar esta parte.':'';
    for(const p of points()){
      const btn=button(Math.round(p.t*100)+'%',()=>{halt();$('at').value=p.t*100;display()});
      btn.setAttribute('aria-pressed',String(p.t===t));$('keys').append(btn);
    }
    $('removePose').disabled=t===0||t===1||!points().some(p=>p.t===t);
    q.render(draft,t,0,true);refine.refresh();
  }
  function record(values){
    halt();
    const t=position(),all=points();
    const frame={...all.find(p=>p.t===t),...current(),...values,t};
    draft.tracks[key]=all.filter(p=>p.t!==t).concat(frame).sort((a,b)=>a.t-b.t);
    display();
  }
  for(const [k,title,min,max] of fields){
    const label=make('label',title,'slider');
    const control=make('input');control.type='range';control.min=min;control.max=max;
    control.setAttribute('aria-label',title);sliders[k]=control;
    const isPivot=k==='px'||k==='py';
    control.oninput=()=>{
      if(!isPivot){record({[k]:Number(control.value)});return}
      halt();
      const pt=[...pivot()];
      pt[k==='px'?0:1]=Number(control.value);
      draft.pivots[key]=pt;display();
    };
    label.append(control,make('output'));
    $(isPivot?'pivot':'sliders').append(label);
  }
  $('part').onchange=e=>{halt();key=e.target.value;display()};
  $('seconds').oninput=e=>{halt();draft.duration=clamp(Number(e.target.value),.4,60);display()};
  $('at').oninput=()=>{halt();display()};
  $('removePose').onclick=()=>{halt();draft.tracks[key]=points().filter(p=>p.t!==position());display()};
  $('resetPose').onclick=()=>record(start());
  $('test').onclick=()=>{
    ref.pause();
    if(running){halt();display();return}
    refine.clearGhost();running=true;$('test').innerHTML=icon('pause');
    const begin=performance.now();
    function progress(now){
      if(!running||!modal.open)return;
      const pct=clamp((now-begin)/(draft.duration*1000));
      $('at').value=Math.round(pct*100);
      $('poseTime').textContent=seconds(pct*draft.duration)+' / '+seconds(draft.duration);
      q.render(draft,pct,0,true);
      if(refURL&&ref.paused&&!ref.seeking)syncReference(pct);
      if(pct<1)editFrame=requestAnimationFrame(progress);
      else{halt();display()}
    }
    editFrame=requestAnimationFrame(progress);
  };
  let drag;
  rig.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    halt();
    const startPoint=new DOMPoint(e.clientX,e.clientY).matrixTransform(q.dragSpace(key));
    const pose=current();
    drag={x:startPoint.x-pose.x,y:startPoint.y-pose.y};
    rig.setPointerCapture(e.pointerId);
  };
  rig.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    const next=new DOMPoint(e.clientX,e.clientY).matrixTransform(q.dragSpace(key));
    record({x:clamp(Math.round(next.x-drag.x),-420,420),y:clamp(Math.round(next.y-drag.y),-340,340)});
  };
  rig.onpointerup=rig.onpointercancel=rig.onlostpointercapture=()=>{drag=null};
  $('gestureForm').onsubmit=e=>{
    e.preventDefault();
    draft.name=$('gestureName').value.trim();
    if(gestures[project.kind].some(g=>g[1]===draft.name)||project.custom.some(c=>c.name===draft.name&&c.action!==draft.action))return errorInDialog('Já existe outro gesto com esse nome.');
    if(!draft.name||!Object.keys(draft.tracks).length){
      errorInDialog('Dê um nome ao gesto e mova pelo menos uma parte.');return;
    }
    halt();
    if(existing){
      project.custom=project.custom.map(c=>c.action===draft.action?clone(draft):c);
      for(const c of project.clips)if(c.action===draft.action){
        c.markers=clone(draft.markers||[]);c.tracks=clone(draft.tracks);c.pivots=clone(draft.pivots);
        if(c.name===existing.name)c.name=draft.name;
        if(c.duration===existing.duration)c.duration=draft.duration;
      }
    } else {
      project.custom.push(clone(draft));project.clips.push(clone(draft));
    }
    selected=liveShot(project,draft);
    modal.close();controls();elapsed=0;drawTimeline();drawEvents();tryShot(selected);
    $('clips').scrollLeft=$('clips').scrollWidth;
  };
  display();
}
$('new').onclick=()=>poseEditor();

// Export only the renderer, the active rig and the selected project. No editor or network dependencies.
function runPlayer(project,art,target){
  const stage=target||document.querySelector('button');
  const player=engine(stage,project,art);
  const manual={},listeners=new Set();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const idle=()=>({name:'Pronto',action:'idle',duration:1});
  let frame=null,previous=null,disposed=false,paused=false,watch=false;
  let index=0,time=0,playing=!project.startIdle,solo=project.startIdle?idle():null;
  let active=playing,state=null,binding=null,generation=0,passed=-1,settle=0;
  const current=()=>solo||project.clips[index];
  function wake(){
    if(!disposed&&!paused&&frame===null)frame=requestAnimationFrame(tick);
  }
  function stopClock(){
    if(frame!==null)cancelAnimationFrame(frame);
    frame=previous=null;
  }
  function unbind(){
    binding?.stop();binding=null;
  }
  function emit(tipo,marker=null){
    const token=generation,shot=current();
    const detail=Object.freeze({tipo,cena:shot.name,marcador:marker?.name??null,
      progresso:marker?.t??clamp(time/shot.duration),reduzido:reduced.matches});
    for(const item of [...listeners]){
      if(disposed||generation!==token)break;
      if(item.type!==tipo||!listeners.has(item))continue;
      try{item.fn(detail)}catch(error){console.error(error)}
    }
    return !disposed&&token===generation;
  }
  function interrupt(){
    const notify=active;
    generation++;active=playing=false;
    stopClock();unbind();
    return !notify||emit('interrupcao');
  }
  function start(i=0,clip=null,run=true){
    if(disposed||!interrupt())return false;
    state=null;index=i;time=0;passed=-1;solo=clip;paused=false;
    active=playing=run;watch=clip?.action==='schedule';
    if(run)wake();else draw(current(),0,0,true);
    return true;
  }
  function enter(name){
    const table=project.machine?.states;
    if(!table||!Object.hasOwn(table,name)||disposed)return false;
    const dest=table[name];
    const shot=dest.event?reaction(project,project.events.findIndex(e=>e.name===dest.event)):null;
    if(!start(0,shot?liveShot(project,shot):idle(),!!shot))return false;
    state=name;watch=false;
    return true;
  }
  function markers(to){
    const list=(current().markers||[]).filter(m=>m.t>passed&&m.t<=to).sort((a,b)=>a.t-b.t);
    passed=to;
    for(const marker of list)if(!emit('marcador',marker))return false;
    return true;
  }
  function draw(shot,phase,dt,exact=false){
    binding?.measure();
    player.render({...shot,...manual},phase,dt,exact);
    const label=project.name+' · '+shot.name+' · '+(project.tap<0?'Toque para reiniciar':project.events[project.tap].name);
    if(stage.getAttribute('aria-label')!==label)stage.setAttribute('aria-label',label);
  }
  function tick(now){
    frame=null;
    if(disposed||paused)return;
    const dt=previous===null?0:Math.min(.065,Math.max(0,now-previous)/1000)*project.speed;
    previous=now;
    const shot=current(),end=shot.duration;
    if(playing)time=reduced.matches?end:time+dt;
    const waiting=watch&&time>=end*.75&&!reduced.matches;
    if(waiting){
      if(!markers(.75))return;
      time-=end*.5;passed=.25;
    }
    const phase=clamp(time/end);
    draw(shot,reduced.matches?.56:phase,dt);
    if(playing&&!markers(phase))return;
    if(playing&&time>=end){
      const remaining=time-end;
      time=end;playing=active=false;
      if(!emit('conclusao'))return;
      if(state&&project.machine.states[state].after){
        enter(project.machine.states[state].after);return;
      }
      if(!solo&&!reduced.matches&&(project.loop||index<project.clips.length-1)){
        index=(index+1)%project.clips.length;
        time=remaining;passed=-1;active=playing=true;
      }
    }
    settle=Math.max(0,settle-dt);
    if(playing||player.pending()||(!reduced.matches&&(settle>0||binding?.moving())))wake();
    else previous=null;
  }
  function refresh(){
    if(disposed)return;
    settle=.32;
    if(paused)draw(current(),clamp(time/current().duration),0,true);
    else wake();
  }
  function changedMotion(){
    if(disposed||paused)return;
    previous=null;wake();
  }
  reduced.addEventListener('change',changedMotion);
  for(const name of ['onpointermove','onpointerleave','onpointercancel']){
    const handle=stage[name];
    stage[name]=event=>{handle(event);if(!paused)refresh()};
  }
  stage.onclick=()=>start(0,liveShot(project,reaction(project,project.tap)));
  function command(name,value){
    if(disposed||!Object.hasOwn(name==='mood'?moods:looks,value))return false;
    if(name==='look')player.focus();
    manual[name]=value;refresh();return true;
  }
  function pulse(channel,id,options){
    if(disposed||paused||!player.pulse(channel,id,options))return false;
    wake();return true;
  }
  const api=Object.freeze({
    destruir(){
      if(disposed)return;
      disposed=true;generation++;active=playing=paused=false;
      stopClock();unbind();listeners.clear();reduced.removeEventListener('change',changedMotion);
      stage.onclick=stage.onpointermove=stage.onpointerleave=stage.onpointercancel=null;
      if(target)target.remove();else stage.replaceChildren();
    },
    assinar(type,fn){
      if(disposed||!['marcador','conclusao','interrupcao'].includes(type)||typeof fn!=='function')return false;
      const item={type,fn};listeners.add(item);
      return ()=>listeners.delete(item);
    },
    slot:(id,value)=>!disposed&&player.slot(id,value),
    acompanhar(target,options={}){
      if(disposed)return false;
      unbind();
      binding=bindTarget(player,target,options,refresh);
      refresh();return !!binding;
    },
    alvo:()=>binding?.status()??'ausente',
    soltarAlvo(){if(!disposed){unbind();refresh()}},
    velocidade(valor){
      if(disposed||![.25,.5,1,1.5,2].includes(valor))return false;
      project.speed=valor;return true;
    },
    estado:()=>({tempo:time,gesto:current().action,rodando:playing,pausado:paused}),
    reproduzir:()=>start(),
    pausar(){
      if(disposed)return;
      paused=true;playing=false;stopClock();
    },
    continuar(){
      if(disposed||!paused)return;
      paused=false;active=playing=true;previous=null;wake();
    },
    humor:value=>command('mood',value),
    olhar:(value,y)=>{
      if(disposed)return false;
      if(Number.isFinite(value)&&Number.isFinite(y)){player.focus(value,y);refresh();return true}
      return command('look',value);
    },
    corpo:(id,options)=>pulse('body',id,options),
    efeito:(id,options)=>pulse('fx',id,options),
    reiniciarEstados:()=>project.machine?enter(project.machine.initial):false,
    repouso(){
      if(disposed)return;
      delete manual.mood;delete manual.look;player.clear();settle=0;
      start(0,idle(),false);
    },
    liberar(){
      if(disposed)return;
      delete manual.mood;delete manual.look;unbind();player.clear();refresh();
    },
    opcoes:()=>{
      const {auto:body,...corpo}=bodyNames,{auto:effect,...efeito}=fxNames;
      return {corpo,efeito,humor:{...moods},olhar:{...looks}};
    },
    estadoAtual:()=>state,
    sinal(nome){
      const next=state&&project.machine.states[state].on;
      return !!next&&Object.hasOwn(next,nome)&&enter(next[nome]);
    },
    eventos:()=>project.events.map(e=>e.name),
    evento(nome){
      if(disposed)return false;
      const shot=reaction(project,project.events.findIndex(e=>e.name===nome));
      if(!shot)return false;
      return start(0,{...liveShot(project,shot),name:nome});
    },
    // External choreography owns the clock until the next play or event.
    pose(nome,t){
      if(disposed||!bounded(t,0,1))return false;
      const i=Number.isInteger(nome)?nome:project.clips.findIndex(c=>c.name===nome);
      if(i<0||i>=project.clips.length)return false;
      if(!interrupt())return false;
      state=null;index=i;solo=null;watch=false;paused=true;
      const clip=project.clips[i];
      time=clip.duration*t;passed=t;
      player.render(clip,t,0,true);
      return true;
    },
    ponto(nome,x,y,espaco='tela'){
      if(disposed||!['tela','palco'].includes(espaco))return null;
      const ids=Object.hasOwn(player.parts,nome)?[nome]:
        Object.keys(player.parts).filter(id=>player.parts[id][0]===nome);
      if(ids.length!==1)return null;
      const id=ids[0],[,px,py]=player.parts[id],svg=player.svg;
      const node=svg.querySelector('#'+CSS.escape(id));
      if(!node?.isConnected)return null;
      const matrix=node.getScreenCTM(),root=svg.getScreenCTM();
      if(!matrix||!root)return null;
      const coord=new DOMPoint(x??px,y??py).matrixTransform(
        espaco==='palco'?root.inverse().multiply(matrix):matrix);
      return Number.isFinite(coord.x+coord.y)?{x:coord.x,y:coord.y}:null;
    },
    cenas:()=>project.clips.map(c=>c.name),
    reagir(nome){
      if(disposed)return false;
      const clip=project.clips.find(c=>c.name===nome);
      if(!clip)return false;
      return start(0,clip);
    }
  });
  if(project.machine)enter(project.machine.initial);
  else if(playing)wake();
  else draw(current(),0,0,true);
  if(!target)window.mascote=api;
  return api;
}
const encode=data=>JSON.stringify(data).replaceAll('<','\\u003c');
function playerHTML(){
  const runnable=$('motor').textContent+'\n('+runPlayer.toString()+')('+encode(project)+','+encode(artFor(project))+');';
  return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mascote interativo</title><style>body{margin:0}button{background:transparent;display:block;border:0;padding:0;width:100%;height:100vh;height:100dvh;cursor:pointer;touch-action:manipulation}button>svg{display:block;width:100%;height:100%}</style><body><button aria-label="Reproduzir animação"></button><script>'+runnable+'<\/script></body></html>';
}
$('export').onclick=()=>{
  showDialog('Exportar '+project.name);
  const stem=project.name.replace(/[^a-zA-Z0-9_-]+/g,'-')||'mascote';
  const save=(ext,code,type)=>{download(stem+ext,code,type);modal.close()};
  content.append(make('p','A exportação usa as cenas da sequência, na ordem e na velocidade escolhidas.'),
    button('Baixar animação HTML',()=>save('.html',playerHTML(),'text/html;charset=utf-8'),'primary wide'),
    make('p','Fundo transparente e controle por JavaScript. Funciona offline. Ao tocar, '+(project.tap<0?'a sequência recomeça.':'o mascote reage a “'+project.events[project.tap].name+'”.')),
    button('Baixar SVG animado',async e=>{
      const btn=e.currentTarget;btn.disabled=true;btn.textContent='Montando SVG…';
      try{
        const code=await exportSVG();
        if(modal.open&&btn.isConnected)save('.svg',code,'image/svg+xml;charset=utf-8');
      }catch(err){if(btn.isConnected){errorInDialog(err.message);btn.disabled=false;btn.textContent='Baixar SVG animado'}}
    },'wide'),
    make('p','Sequência para usar como imagem, sem JavaScript. '+(project.kind==='fox'||project.vector?'Arte vetorial.':'As texturas de imagem ficam incorporadas.')),
    button('Salvar projeto editável',()=>save('.json',JSON.stringify(project),'application/json'),'wide'),
    make('p','O arquivo JSON inclui as imagens, os gestos e as cenas deste personagem. Use Abrir projeto para continuar.'));
};
function validateProject(p){
  const validText=s=>typeof s==='string'&&s.length>0&&s.length<400;
  if(!p||p.version!==1||!Object.hasOwn(gestures,p.kind)||!validText(p.name)||!validText(p.role)
    ||![.25,.5,1,1.5,2].includes(p.speed)||typeof p.loop!=='boolean'||!Array.isArray(p.layers)||p.layers.length>(p.vector?capacity.layers:10)
    ||(p.kind==='custom'&&!p.layers.length)||!Array.isArray(p.custom)||!Array.isArray(p.clips)||!p.clips.length)throw Error();
  validateSlots(p.layers);rigOrder(p.layers);validateHands(p.layers,p.hands);validateStates(p);
  if(p.connected!==undefined){
    if(!Array.isArray(p.connected)||p.connected.length<2||p.connected.length>p.layers.length||
       new Set(p.connected).size!==p.connected.length)throw Error('Selecione peças distintas para revisar a silhueta.');
    for(const k of p.connected)jointIndex(p.layers,k);
  }
  if(p.vector&&(p.kind!=='custom'||readVector(p.vector).pieces.length!==p.layers.length))throw Error();
  for(const layer of p.layers)if(!validText(layer.name)||!Number.isFinite(layer.px)||!Number.isFinite(layer.py)||
    (!p.vector&&(typeof layer.src!=='string'||!/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(layer.src))))throw Error();
  for(const layer of p.layers){
    if(layer.curtain!=null&&(!Number.isFinite(layer.curtain)||layer.curtain<=0||layer.curtain>1280))throw Error();
    if(layer.reveal!=null&&(!Number.isFinite(layer.reveal)||layer.reveal<0||layer.reveal>100))throw Error();
  }
  if(!Array.isArray(p.events)||p.events.length>capacity.events||!p.events.length||!Number.isInteger(p.tap)||p.tap< -1||p.tap>=p.events.length||typeof p.startIdle!=='boolean')throw Error();
  if(p.live&&(!validMotion(p.live.motion)||!Object.hasOwn(moods,p.live.mood)||!Object.hasOwn(looks,p.live.look)))throw Error();
  for(const id of [p.gaze,p.follow,p.mouth])if(id&&!p.layers.some((_,i)=>'part'+i===id))throw Error();
  if(p.ground!=null&&(!Number.isFinite(p.ground)||p.ground<190||p.ground>410))throw Error();
  for(const ev of p.events){
    if(!validText(ev.name)||!validText(ev.action))throw Error();
    const builtin=gestures[p.kind].map(clipFrom).find(s=>s.action===ev.action);
    if(!builtin&&!p.custom.some(c=>c.action===ev.action))throw Error();
    if(ev.settings!==undefined){
      const s=ev.settings;
      if(!s||Object.keys(s).some(k=>!['motion','mood','duration','look'].includes(k))||
        ('duration' in s&&!bounded(s.duration,.4,60))||('motion' in s&&!validMotion(s.motion))||
        ('mood' in s&&!Object.hasOwn(moods,s.mood))||('look' in s&&!Object.hasOwn(looks,s.look)))throw Error('Configuração de evento inválida.');
    }
    if(ev.markers!==undefined&&(!Array.isArray(ev.markers)||ev.markers.some(m=>!validText(m.name)||!bounded(m.t,0,1))))throw Error('Marcador inválido.');
    ev.shot=builtin||null;
  }
  for(const c of [...p.clips,...p.custom]){
    validateContacts(p.layers,c,p.hands);
    if(c.markers!==undefined&&(!Array.isArray(c.markers)||c.markers.some(m=>!validText(m.name)||!bounded(m.t,0,1))))throw Error();
    if(c.motion&&!validMotion(c.motion))throw Error();
    if(!validText(c.name)||!validText(c.action)||!Object.hasOwn(moods,c.mood)||!Object.hasOwn(looks,c.look)||
      !Number.isFinite(c.duration)||c.duration<.4||c.duration>60)throw Error();
    if(!c.tracks){if(!gestures[p.kind].some(g=>g[0]===c.action))throw Error();continue}
    if(!c.pivots||typeof c.pivots!=='object'||typeof c.tracks!=='object')throw Error();
    const keys=p.kind==='custom'?['animal',...p.layers.map((_,i)=>'part'+i)]:Object.keys(axes[p.kind]);
    if(!Object.keys(c.tracks).every(k=>keys.includes(k)))throw Error();
    for(const axis of Object.values(c.pivots))if(!Array.isArray(axis)||axis.length!==2||!axis.every(Number.isFinite))throw Error();
    for(const points of Object.values(c.tracks)){
      if(!Array.isArray(points)||!points.length)throw Error();
      if(points.some((point,i)=>!Number.isFinite(point.t)||(point.curve!==undefined&&!validCurve(point.curve))||point.t<0||point.t>1||(i&&point.t<=points[i-1].t)))throw Error();
      for(const point of points)if(['sx','sy','reveal'].some(k=>point[k]!=null&&(!Number.isFinite(point[k])||Math.abs(point[k])>500)))throw Error();
      for(const point of points)if(!['t','x','y','angle','scale','alpha'].every(key=>Number.isFinite(point[key])))throw Error();
    }
  }
}
$('open').setAttribute('aria-label','Abrir projeto');
$('open').onclick=()=>$('loadProject').click();
$('loadProject').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  try{const input=JSON.parse(await file.text());validateProject(input);projects.push(input);switchTo(projects.length-1);message('Projeto aberto.')}
  catch{message('Abra o arquivo JSON exportado pelo estúdio.')}
};
const initial=({pipa:0,lume:1,pingo:2})[location.hash.slice(1)];
switchTo(Number.isInteger(initial)?initial:1);
requestAnimationFrame(frame);
