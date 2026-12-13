// The controls edit the same optional fields used by the offline player.
function rigControls(container,items){
  const box=make('div',null,'parentPanel');
  const part=optionsFor(Object.fromEntries(Object.entries(items).slice(1)),'part0','Camada vinculada');
  part.id='rigPiece';
  const content=make('div');
  function field(node,title,input){
    const l=make('label',title);l.append(input);node.append(l);
  }
  function refresh(){
    content.replaceChildren();
    const layer=project.layers[+part.value.slice(4)];
    const parent=optionsFor({...items,'':'Palco'},layer.parent||'','Acompanhar camada');
    parent.id='rigParent';
    for(const opt of parent.options)opt.disabled=opt.value===part.value;
    parent.onchange=()=>{
      const old=layer.parent;
      layer.parent=parent.value;
      try{rigOrder(project.layers);for(const c of [...project.clips,...project.custom])validateContacts(project.layers,c)}catch(err){
        layer.parent=old;parent.value=old||'';message(err.message);return;
      }
      player=engine(stage,project,artFor(project));tryShot(selected);
    };
    field(content,'Acompanhar camada',parent);
    if(layer.span){
      const tip=project.layers[+layer.span.to.slice(4)];
      content.append(make('small','A extremidade acompanha '+tip.name+'. Anime essa peça para mover a articulação.'));
      return;
    }
    const toggle=make('input');toggle.id='spring';toggle.type='checkbox';toggle.checked=!!layer.spring;
    const line=make('label',null,'check');line.append(toggle,make('span','Mola e inércia'));content.append(line);
    toggle.onchange=()=>{
      if(toggle.checked)layer.spring={...springDefault};else delete layer.spring;
      refresh();tryShot(selected);
    };
    if(!layer.spring)return;
    for(const [k,label] of [['strength','Força'],['frequency','Freq. (Hz)'],['damping','Amortec.']]){
      const cell=make('div',null,'tuner'),slider=make('input'),out=make('output');
      slider.type='range';[slider.min,slider.max]=springRange[k];slider.step=k==='strength'?1:.01;
      slider.setAttribute('aria-label',label);slider.value=layer.spring[k]??springDefault[k];out.textContent=slider.value;
      slider.oninput=()=>{layer.spring[k]=+slider.value;out.textContent=slider.value};
      slider.onchange=()=>tryShot(selected);
      cell.append(make('span',label),slider,out);content.append(cell);
    }
  }
  box.append(make('h3','Hierarquia e física'));
  field(box,'Camada vinculada',part);
  box.append(content,make('small','As poses desta peça passam a ser relativas à camada escolhida. Objetos do cenário podem ficar no palco.'));
  container.append(box);part.onchange=refresh;refresh();
}
function contextualDialog(){
  showDialog('Criar pelo contexto');
  content.innerHTML=`<form><p>Descreva o que aconteceu. O Estúdio sugere uma reação com base no evento e na função do mascote.</p>
    <label>Evento<input id="intent" maxlength="55" required placeholder="Ex. Meta de rega atingida"></label>
    <label>Reação<select id="idea"></select></label>
    <div class="inline"><label>Parte principal<select id="hero"><option value="animal">Conjunto</option></select></label>
    <label>Objeto<select id="prop"><option value="">Nenhum</option></select></label></div>
    <div class="recipebox" id="suggestion"></div>
    <button class="wide primary">Criar gesto e evento</button></form>`;
  for(const [i,l] of project.layers.entries()){
    for(const id of ['hero','prop'])$(id).add(new Option(l.name,'part'+i));
  }
  const input=() => ({event:$('intent').value.trim(),template:$('idea').value,target:$('hero').value,prop:$('prop').value});
  function tell(){
    const a=suggest().find(a=>a.id===$('idea').value);
    $('suggestion').textContent=[a.movement,moods[a.mood],fxNames[a.fx],$('prop').value?a.object||'Revelar objeto':''].filter(Boolean).join(' · ');
  }
  $('intent').oninput=()=>{
    $('idea').replaceChildren(...suggest({event:input().event,context:project.role}).map(a=>new Option(a.name,a.id)));tell();
  };
  $('intent').oninput();$('idea').onchange=$('prop').onchange=tell;
  content.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const data=input();
    if(!data.event||[...project.events,...project.custom,...gestures[project.kind].map(clipFrom)].some(c=>c.name===data.event))
      return errorInDialog('Escolha um nome novo.');
    if(project.events.length>=capacity.events)return errorInDialog('Limite de eventos atingido.');
    let clip;
    try{clip=compose(project,data)}catch(err){return errorInDialog(err.message||'Revise as partes.')}
    project.events.push({action:clip.action,name:clip.name,shot:null});
    project.custom.push(clip);project.clips.push(clone(clip));
    selected=clone(clip);delete project.live;modal.close();drawEvents();controls();drawTimeline();tryShot(selected);
  };
}
function poseTools({draft,rig,position,points,replace,seek}){
  const panel=make('details',null,'refine');
  panel.innerHTML=`<summary>Curvas e comparação</summary>
    <div class="row"><button type="button" id="copyTrack">Copiar trilha</button><button type="button" disabled id="pasteTrack">Colar</button>
    <button type="button" id="reverseTrack">Inverter</button></div>
    <label class="check"><input id="onion" type="checkbox"> Ver poses vizinhas</label>
    <div class="row"><button type="button" id="impact">Marcar impacto</button><div id="impactMarks" class="keys"></div></div>
    <label>Curva até a próxima pose<select id="curve"><option value="">Suave automática</option><option value="0,0,1,1">Linear</option><option value=".42,0,.58,1">Acelerar e frear</option><option value=".18,.8,.25,1.35">Ultrapassar e voltar</option><option value="custom">Personalizada</option></select></label>
    <div id="curvePanel"><svg viewBox="0 0 180 140" aria-label="Curva de progresso">
    <path d="M12 20H168V120H12Z" fill="#fff" stroke="#d8d6eb"/>
    <path id="handles" fill="none" stroke="#aca2cd"/><path id="plot" fill="none" stroke="#6345d9" stroke-width="3"/></svg>
    <div id="knobs"></div></div>`;
  $('keys').after(panel);
  const curve=$('curve'),knobs=[];
  let buffer,ghost;
  function edit(fn){replace(fn(clone(points())))}
  function anchor(){return Math.max(0,points().findLastIndex(p=>p.t<=position()+1e-7))}
  function setCurve(c){edit(a=>{const i=anchor();if(c)a[i].curve=c;else delete a[i].curve;return a})}
  curve.onchange=()=>setCurve(!curve.value?null:curve.value==='custom'?[.24,.1,.34,1]:curve.value.split(',').map(Number));
  for(const [i,title] of ['X1','Y1','X2','Y2'].entries()){
    const slider=make('input');knobs.push(slider);slider.type='range';slider.min=i%2?-2:0;slider.max=i%2?3:1;slider.step=.01;
    slider.setAttribute('aria-label',title);const l=make('label',title);l.append(slider);$('knobs').append(l);
    slider.oninput=()=>setCurve(knobs.map(el=>+el.value));
  }
  $('copyTrack').onclick=()=>{buffer=clone(points());$('pasteTrack').disabled=false};
  $('pasteTrack').onclick=()=>replace(clone(buffer));
  $('reverseTrack').onclick=()=>edit(a=>[...a].reverse().map((k,i)=>{
    const prior=a[a.length-i-2]?.curve,frame={...k,t:+(1-k.t).toFixed(9)};
    if(prior)frame.curve=[1-prior[2],1-prior[3],1-prior[0],1-prior[1]];
    else delete frame.curve;
    return frame;
  }));
  $('impact').onclick=()=>{
    const t=position(),list=draft.markers||[];
    draft.markers=list.some(m=>m.t===t)?list.filter(m=>m.t!==t):list.concat({name:'Impacto',t}).sort((a,b)=>a.t-b.t);
    refresh();
  };
  $('onion').onchange=refresh;
  function clearGhost(){ghost?.remove();ghost=null}
  function refresh(){
    const i=anchor(),a=points(),c=a[i].curve;
    curve.disabled=i===a.length-1;
    $('curvePanel').hidden=curve.disabled||!c;
    curve.value=c?([...curve.options].find(o=>o.value.split(',').length===4&&o.value.split(',').every((v,j)=>+v===c[j]))?.value||'custom'):'';
    if(c){
      knobs.forEach((el,j)=>el.value=c[j]);
      const point=(x,y)=>(12+156*x)+' '+(120-100*y);
      const A=point(c[0],c[1]),B=point(c[2],c[3]);
      $('handles').setAttribute('d','M12 120L'+A+'M168 20L'+B);
      $('plot').setAttribute('d','M12 120C'+A+' '+B+' 168 20');
    }
    $('impactMarks').replaceChildren(...(draft.markers||[]).map(m=>button(m.name+' '+number(m.t*100)+'%',()=>seek(m.t))));
    $('impact').textContent=draft.markers?.some(m=>m.t===position())?'Desmarcar':'Marcar impacto';
    clearGhost();
    if(!$('onion').checked||!panel.open)return;
    ghost=make('div',null,'ghost');rig.prepend(ghost);
    for(const t of [a.findLast(p=>p.t<position())?.t,a.find(p=>p.t>position())?.t]){
      if(t==null)continue;
      const el=make('div');ghost.append(el);
      const r=engine(el.attachShadow({mode:'open'}),project,artFor(project),true);
      r.svg.style.cssText='display:block;width:100%;height:100%';r.render(draft,t,0,true);
    }
  }
  panel.ontoggle=refresh;
  return {refresh,clearGhost};
}
