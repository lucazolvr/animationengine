// A live mix is saved with each project. Adding a scene snapshots it independently.
function optionsFor(items,value,label){
  const el=make('select');
  el.setAttribute('aria-label',label);
  for(const [id,name] of Object.entries(items))el.add(new Option(name,id));
  el.value=value;
  return el;
}
function fieldsForMotion(parent,model,change,live=false){
  const fields=make('div',null,'motionFields');
  const settings={...motionDefaults,...model.motion};
  model.motion=settings;
  for(const [key,title,items] of [['body','Corpo',bodyNames],['fx','Efeito',fxNames]]){
    const cell=make('div'),caption=make('label',title),row=make('div',null,'row');
    const el=optionsFor(items,settings[key],title);
    el.id=(live?'live':'clip')+key;caption.htmlFor=el.id;
    el.onchange=()=>{settings[key]=el.value;change(key,true)};
    row.append(el);
    if(live){
      const run=button('',()=>change(key,true),'solo');
      run.id=key==='body'?'pulse':'burst';
      run.innerHTML=icon('play');
      run.title=key==='body'?'Testar corpo agora':'Testar efeito agora';
      run.setAttribute('aria-label',run.title);row.append(run);
    }
    cell.append(caption,row);fields.append(cell);
  }
  parent.append(fields);
  const details=make('details',null,'fine');
  details.append(make('summary','Ajustar tempo e intensidade'));
  const controls={};
  const stats=make('small');
  const tell=()=>{
    stats.textContent='Salto de '+settings.air+' intervalos a 60 fps · '+Math.round(settings.air/60*1000)+' ms entre apoios antes de ajustar à cena.';
  };
  for(const [key,title,unit,chan] of [['height','Amplitude',' px','body'],['air','Voo',' q','body'],['at','Início','%','both'],['amount','Opacidade','%','fx'],
    ['count','Partículas','','fx'],['direction','Direção','°','fx'],['gravity','Gravidade','%','fx'],
    ['velocity','Velocidade do efeito','%','fx'],['lifetime','Duração',' cs','fx']]){
    const row=make('label',null,'tuner'),slider=make('input'),value=make('output');
    controls[key]=slider;
    slider.type='range';[slider.min,slider.max]=ranges[key];slider.step=1;slider.value=settings[key];
    slider.setAttribute('aria-label',key==='amount'?'Opacidade do efeito':title);
    function display(){value.textContent=key==='at'&&!settings.at?'Auto':settings[key]+unit;tell()}
    slider.oninput=()=>{settings[key]=+slider.value;display();change(chan,false)};
    slider.onchange=()=>{if(live&&key==='at')tryShot(model);else change(chan,true)};
    display();row.append(make('span',title),slider,value);details.append(row);
  }
  const reset=button('Restaurar ajustes',()=>{
    for(const [key,slider] of Object.entries(controls)){
      slider.value=motionDefaults[key];slider.oninput()
    }
    if(live)tryShot(model);
  },'link');
  details.append(stats,reset);parent.append(details);
}
function updateLive(){
  project.live={mood:selected.mood,look:selected.look,motion:{...selected.motion}};
}
function wake(){
  if(!playing&&!preview){frozen=false;$('current').textContent='Pronto'}
}
function applyFace(key,value){
  selected[key]=value;updateLive();
  if(preview)preview.shot[key]=value;
  if(playing)overrides[key]=value;
  wake();
}
function triggerChannel(key,fire){
  updateLive();
  if(!fire)return;
  wake();
  const plan=motionPlan(selected);
  for(const channel of (key==='both'?['body','fx']:[key])){
    const id=selected.motion[channel];
    const fallback=channel==='body'?'jump':'shine';
    const next=id==='auto'?(plan[channel]==='off'?fallback:plan[channel]):id;
    player.pulse(channel,next,selected.motion);
    if(next==='off')message(channel==='body'?'Impulso desativado.':'Efeito desativado.');
  }
}
function extraPanel(){
  const panel=make('div',null,'extraPanel');panel.id='mixer';
  $('controls').append(panel);
  fieldsForMotion(panel,selected,triggerChannel,true);
  const composeBtn=button('Criar pelo contexto',contextualDialog,'wide');composeBtn.id='contextual';panel.append(composeBtn);
  if(project.kind!=='custom')return;
  const details=make('details',null,'mapping');
  details.append(make('summary','Configurar camadas · '+project.layers.length));
  const items={'':'Nenhuma'};
  project.layers.forEach((l,i)=>items['part'+i]=l.name);
  for(const [key,title] of [['gaze','Olhos ou pupilas'],['mouth','Boca'],['follow','Parte que balança após o impulso']]){
    const label=make('label',title);
    const select=optionsFor(items,project[key]||'',title);
    select.id='map'+key;
    select.onchange=()=>{
      if(select.value&&['gaze','mouth','follow'].some(k=>k!==key&&project[k]===select.value)){
        select.value=project[key]||'';message('Essa camada já tem outra função.');return
      }
      project[key]=select.value;wake();
      if(key==='follow')player.pulse('body','jump',selected.motion);
      else { controls();document.querySelector('.mapping').open=true }
    };
    label.append(select);details.append(label);
  }
  const shadow=make('input');shadow.type='checkbox';shadow.checked=!!project.shadow;
  shadow.onchange=()=>{project.shadow=shadow.checked;wake()};
  const check=make('label',null,'check');check.append(shadow,make('span','Sombra no chão'));details.append(check);
  const ground=make('input');ground.type='range';ground.min=190;ground.max=410;ground.value=project.ground||374;
  ground.oninput=()=>{project.ground=+ground.value;wake()};
  const groundLabel=make('label','Altura do chão');groundLabel.append(ground);details.append(groundLabel);
  details.append(make('small','A expressão muda a abertura e a inclinação dos olhos. Ajuste o eixo de cada parte em Criar gesto.'));
  rigControls(details,items);panel.append(details);
}
