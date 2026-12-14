(()=>{
'use strict';
// The flat SVG paint order never changes. Parent transforms are composed in stage
// space, so a wing can stay behind the body while following its movement.
const capacity={layers:128,events:256};
const springDefault={strength:55,frequency:3.5,damping:.54};
const springRange={strength:[0,100],frequency:[1,10],damping:[.2,1]};
const bounded=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
const jointPoint=p=>Array.isArray(p)&&p.length===2&&p.every(v=>bounded(v,-8192,8192));
const jointIndex=(layers,key)=>{
  if(typeof key!=='string'||!/^part(0|[1-9]\d*)$/.test(key)||!layers[+key.slice(4)])
    throw Error('Camada de contato inexistente: '+key);
  return +key.slice(4);
};
// Each declared digit can have multiple drawings, but just one is active.
// Count the thumb once. A mitten or claw may use a single slot.
function validateHands(layers,hands=[]){
  if(!Array.isArray(hands)||hands.length>layers.length)throw Error('Lista de mãos inválida.');
  const taken=new Set();
  for(const hand of hands){
    const {wrist,count,digits}=hand||{};
    jointIndex(layers,wrist);
    if(taken.has(wrist)||!Number.isInteger(count)||count<1||count>layers.length||
      !Array.isArray(digits)||digits.length!==count)throw Error('Confira o punho e o número de dedos.');
    taken.add(wrist);
    for(const choices of digits){
      if(!Array.isArray(choices)||!choices.length)throw Error('Cada dedo precisa de uma camada.');
      for(const part of choices){
        let parent=layers[jointIndex(layers,part)].parent;
        while(parent&&parent!==wrist)parent=layers[jointIndex(layers,parent)].parent;
        if(!parent||taken.has(part))throw Error('Dedo repetido ou fora do punho em '+part+'.');
        taken.add(part);
      }
    }
  }
}
function validateContacts(layers,shot,hands=[]){
  const intervals=new Map();
  for(const field of ['pins','checks']){
    const rules=shot[field];
    if(rules===undefined)continue;
    if(!Array.isArray(rules)||rules.length>256)throw Error('Lista de contatos inválida.');
    for(const rule of rules){
      const {part,point,target,at,start=0,end=1,fade=0,tolerance=.5}=rule||{};
      const layer=layers[jointIndex(layers,part)];
      if(target!==undefined)jointIndex(layers,target);
      if(!jointPoint(at)||(point!==undefined&&!jointPoint(point))||
         !bounded(start,0,1)||!bounded(end,start,1)||!bounded(fade,0,1)||
         !bounded(tolerance,0,640)||target===part)throw Error('Contato inválido em '+layer.name+'.');
      if(rule.axis!==undefined){
        const a=rule.axis;
        if(!a||!jointPoint(a.point)||!jointPoint(a.at)||separation(a.point,jointAt(layers,part,point))<.01||
          separation(a.at,at)<.01)throw Error('O segundo contato precisa de dois pontos distintos.');
      }
      if(rule.grip!==undefined){
        const {front,back,minPixels=4}=rule.grip||{};
        const hand=hands.find(h=>h.wrist===part),digits=hand?.digits.flat();
        if(!target||!digits?.includes(front)||!digits.includes(back)||digits.includes(target)||
          hand.digits.some(d=>d.includes(front)&&d.includes(back))||
          !(jointIndex(layers,back)<jointIndex(layers,target)&&jointIndex(layers,target)<jointIndex(layers,front))||
          !Number.isInteger(minPixels)||!bounded(minPixels,1,640*430))
          throw Error('Confira a mão e a ordem de pintura da pegada em '+layer.name+'.');
      }
      if(field==='checks')continue;
      if(layer.span)throw Error('Fixe a extremidade, não o segmento '+layer.name+'.');
      const list=intervals.get(part)||[];
      if(list.some(([a,b])=>start-fade<=b+1e-9&&end+fade>=a-1e-9))
        throw Error('Apoios sobrepostos em '+layer.name+'.');
      list.push([start-fade,end+fade]);intervals.set(part,list);
    }
  }
  if(shot.pins?.length)rigOrder(layers,shot.pins);
}
function rigOrder(layers,pins=[]){
  const result=[],seen=new Set(),pending=new Set();
  function walk(i){
    if(seen.has(i))return;
    if(pending.has(i))throw Error('Uma camada não pode ser ancestral de si mesma.');
    pending.add(i);
    const {parent,spring,span,px,py}=layers[i];
    if(layers[i].basis!==undefined&&!bounded(layers[i].basis,-360,360))throw Error('Eixo local inválido.');
    if(span!==undefined){
      if(!span||!jointPoint(span.end)||Math.hypot(span.end[0]-px,span.end[1]-py)<.01||
        (span.point!==undefined&&!jointPoint(span.point))||
        (span.range!==undefined&&(!jointPoint(span.range)||span.range[0]<0||span.range[1]<=span.range[0])))
        throw Error('Confira os extremos e o alcance de '+layers[i].name+'.');
      walk(jointIndex(layers,span.to));
    }
    for(const pin of pins)if(pin.part==='part'+i&&pin.target)walk(jointIndex(layers,pin.target));
    if(parent!=null&&parent!==''){
      if(typeof parent!=='string'||!/^part(0|[1-9]\d*)$/.test(parent)||!layers[+parent.slice(4)])
        throw Error('Camada pai inexistente.');
      walk(+parent.slice(4));
    }
    if(spring!==undefined&&(!spring||typeof spring!=='object'||Array.isArray(spring)||
      !Object.entries(spring).every(([k,v])=>Object.hasOwn(springRange,k)&&bounded(v,...springRange[k]))))
      throw Error('Ajustes de mola inválidos.');
    pending.delete(i);seen.add(i);result.push(i);
  }
  layers.forEach((_,i)=>walk(i));
  return result;
}
function validateStates(p){
  if(p.machine===undefined)return;
  const {initial,states}=p.machine||{};
  const valid=k=>typeof k==='string'&&k.trim()&&k.length<=80&&Object.hasOwn(states,k);
  if(!states||Array.isArray(states)||typeof states!=='object'||!valid(initial)||Object.keys(states).length>256)
    throw Error('Estado inicial inválido.');
  for(const [key,state] of Object.entries(states)){
    if(!valid(key)||!state||!state.on||typeof state.on!=='object'||Array.isArray(state.on)||
       (state.event!=null&&!p.events.some(e=>e.name===state.event))||
       (state.after!=null&&(!state.event||!valid(state.after)))||
       Object.entries(state.on).some(([signal,dest])=>!signal.trim()||!valid(dest)))
      throw Error('Confira o evento e as transições de '+key+'.');
  }
}
function bezierTime(u,curve){
  const [x1,y1,x2,y2]=curve;
  const cubic=(s,a,b)=>3*s*(1-s)*((1-s)*a+s*b)+s*s*s;
  if(u<=0||u>=1)return u;
  let a=0,b=1;
  for(let i=0;i<16;i++){
    const m=(a+b)/2;
    if(cubic(m,x1,x2)<u)a=m;else b=m;
  }
  return cubic((a+b)/2,y1,y2);
}
function validCurve(c){
  return Array.isArray(c)&&c.length===4&&c.every((v,i)=>i%2?bounded(v,-2,3):bounded(v,0,1));
}
// Solve the damped response at fixed 120 Hz. Cache by track identity, so a seek,
// an offline export and a slow device sample exactly the same trajectory.
const springCache=new WeakMap();
function lagTrack(points,seconds,s){
  const id=[seconds,s.frequency,s.damping].join('/');
  const stored=springCache.get(points)||new Map();
  if(stored.has(id))return stored.get(id);
  const count=Math.ceil(seconds*120),step=seconds/count,w=2*Math.PI*s.frequency;
  const keys=['x','y','angle','scale','sx','sy'];
  const velocity=keys.map(()=>0),first=interpolate(points,0);
  const pose=keys.map(k=>first[k]??100),samples=[];
  for(let i=0;i<=count;i++){
    const target=interpolate(points,i/count),sample={t:i/count};
    keys.forEach((k,j)=>{
      const v=target[k]??100;
      const force=w*w*(v-pose[j])-2*s.damping*w*velocity[j];
      velocity[j]+=step*force;pose[j]+=step*velocity[j];
      sample[k]=pose[j]-v;
    });
    samples.push(sample);
  }
  if(stored.size>=32)stored.delete(stored.keys().next().value);
  stored.set(id,samples);springCache.set(points,stored);
  return samples;
}
function secondary(layer,key,project,shot,t,physical){
  const s={...springDefault,...layer.spring};
  const weight=s.strength/100;
  let dx=0,dy=0,rot=0,stretch=0;
  for(let k=key;k;k=k==='animal'?null:project.layers[+k.slice(4)].parent||'animal'){
    const points=shot.tracks?.[k];
    if(!points)continue;
    const samples=lagTrack(points,shot.duration,s),idx=clamp(t)*(samples.length-1);
    const a=samples[Math.floor(idx)],b=samples[Math.ceil(idx)];
    const val=name=>a[name]+(b[name]-a[name])*(idx%1);
    dx+=val('x');dy+=val('y');rot+=val('angle');
    stretch+=val('scale')+val('sy')-val('sx');
  }
  const f=physical.follow||0;
  const x=clamp(dx*.33,-25,25)*weight,y=clamp(dy*.33+6*f,-25,25)*weight;
  const angle=clamp(rot*.58+dx*.16+f*15,-24,24)*weight;
  const z=clamp(stretch*.004+dy*.001,-.13,.13)*weight;
  return {x,y,angle,z};
}

// Read SVG transforms without layout. Exporters also render detached SVG trees.
function poseMatrix(el){
  const list=el.transform.baseVal,m=new DOMMatrix();
  for(let i=0;i<list.numberOfItems;i++)m.multiplySelf(list.getItem(i).matrix);
  return m;
}
function matrixText(m){
  return 'matrix('+[m.a,m.b,m.c,m.d,m.e,m.f].join(' ')+')';
}
function jointAt(layers,key,point){
  if(point)return point;
  const l=layers[+key.slice(4)];
  return [l.px,l.py];
}
function xy(m,[x,y]){
  return [m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f];
}
function separation([a,b],[c,d]){return Math.hypot(a-c,b-d)}
function weightAt({start=0,end=1,fade=0},t){
  const distance=Math.max(start-t,t-end,0);
  return !distance?1:fade?smooth(clamp(1-distance/fade)):0;
}
// A single articulated piece joins a fixed socket on its parent to a moving
// endpoint. Rotate and stretch along its rest axis; preserve cross-section.
function spanPose(layer,parent,tip,layers){
  const {px,py,span}=layer;
  const [x,y]=xy(tip,jointAt(layers,span.to,span.point));
  const [u,v]=xy(parent.inverse(),[x,y]);
  if(!Number.isFinite(u+v))return parent;
  const dx=span.end[0]-px,dy=span.end[1]-py;
  const ratio=Math.hypot(u-px,v-py)/Math.hypot(dx,dy);
  const angle=(a,b)=>Math.atan2(b,a)*180/Math.PI;
  return parent.translate(px,py).rotate(angle(u-px,v-py)).scale(ratio,1)
    .rotate(-angle(dx,dy)).translate(-px,-py);
}

// Only copy a small, inert SVG vocabulary. Project files go through this same parser.
function readVector(text){
  if(typeof text!=='string'||text.length>3e6||/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('SVG inválido');
  const source=new DOMParser().parseFromString(text,'image/svg+xml').documentElement;
  if(source.localName!=='svg'||source.querySelector('parsererror,script,foreignObject,image,style'))throw Error('SVG inválido');
  const tags=new Set('svg g defs path rect circle ellipse polygon polyline line use clipPath mask linearGradient radialGradient stop'.split(' '));
  const fields=new Set(('id href transform fill fill-rule fill-opacity stroke stroke-opacity opacity stroke-linecap stroke-linejoin stroke-width stroke-dasharray stroke-dashoffset stroke-miterlimit '+
    'd x y width height x1 x2 y1 y2 cx cy fx fy r rx ry offset gradientUnits gradientTransform spreadMethod points clip-rule mask maskUnits maskContentUnits clip-path clipPathUnits stop-color stop-opacity').split(' '));
  const ns='http://www.w3.org/2000/svg';
  const viewBox=source.getAttribute('viewBox')?.trim().split(/[ ,\s]+/).map(Number)||
    [0,0,parseFloat(source.getAttribute('width')),parseFloat(source.getAttribute('height'))];
  if(viewBox.length!==4||!viewBox.every(Number.isFinite)||viewBox[2]<=0||viewBox[3]<=0)throw Error('viewBox');
  const ids=new Map();
  let count=0;
  function safeId(key){if(!ids.has(key))ids.set(key,'vector-'+ids.size);return ids.get(key)}
  function copy(src,root=false) {
    if(!tags.has(src.localName))return null;
    if(++count>3500)throw Error('SVG grande');
    const node=document.createElementNS(ns,root?'g':src.localName);
    for(const a of [...src.attributes]){
      const k=a.localName;
      if(!fields.has(k))continue;
      let value=a.value.trim();
      if(k==='id')value=safeId(value);
      else if(k==='href'){
        if(!value.startsWith('#'))continue;
        value='#'+safeId(value.slice(1));
      }else if(/^url\(#[^()\s]+\)$/.test(value))value='url(#'+safeId(value.slice(5,-1))+')';
      else if(/[():;\\]/.test(value)&&!(/^(?:rotate|translate|scale|matrix|skew[XY])\s*\([-0-9.eE,+\s]+\)(?:[\s,]*(?:rotate|translate|scale|matrix|skew[XY])\s*\([-0-9.eE,+\s]+\))*$/.test(value)||/^rgba?\([0-9.,%\s]+\)$/.test(value)))continue;
      node.setAttribute(k,value);
    }
    if(!root)for(const child of src.children){const next=copy(child);if(next)node.append(next)}
    return node;
  }
  const common=copy(source,true),defs=[],pieces=[];
  const scale=320/Math.max(viewBox[2],viewBox[3]);
  const fit=translate(320,215)+' scale('+scale+')'+translate(-viewBox[0]-viewBox[2]/2,-viewBox[1]-viewBox[3]/2);
  for(const child of source.children){
    const c=copy(child);if(!c)continue;
    if(['defs','linearGradient','radialGradient','mask','clipPath'].includes(child.localName)){defs.push(c);continue}
    const group=document.createElementNS(ns,'g');
    group.setAttribute('transform',fit);
    const style=common.cloneNode(false);style.removeAttribute('id');style.append(c);group.append(style);
    const name=(child.getAttribute('aria-label')||child.getAttribute('id')||'Parte '+(pieces.length+1)).slice(0,55);
    pieces.push({name,node:group});
  }
  if(pieces.length>capacity.layers||!pieces.length)throw Error('Grupos inválidos');
  return {defs,pieces};
}

// Slot coordinates belong to the parent part, in the same space as its pivot.
// Never parse markup or fetch remote URLs supplied by the application.
function slotValue(slot,value){
  if(typeof value!=='string')return false;
  if(slot.type==='text')return value.length<=512;
  if(value.length>8*1024*1024)return false;
  const m=/^data:image\/(png|jpeg|webp);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(value);
  if(!m)return false;
  try{
    const bytes=atob(m[2]);
    if(m[1]==='png')return bytes.startsWith('\x89PNG\r\n\x1a\n')&&bytes.slice(12,16)==='IHDR';
    if(m[1]==='jpeg')return bytes.startsWith('\xff\xd8\xff')&&bytes.endsWith('\xff\xd9');
    return bytes.startsWith('RIFF')&&bytes.slice(8,12)==='WEBP';
  }catch{return false}
}
function validateSlots(layers){
  const ids=new Set();
  for(const {slot:s} of layers){
    if(s===undefined)continue;
    if(!s||typeof s.id!=='string'||!s.id.trim()||s.id.length>80||ids.has(s.id)||
       !['text','image'].includes(s.type)||!Array.isArray(s.box)||s.box.length!==4||
       !s.box.every(n=>bounded(n,-8192,8192))||s.box[2]<=0||s.box[3]<=0||
       (s.initial!=null&&!slotValue(s,s.initial))||
       (s.radius!==undefined&&!bounded(s.radius,0,8192))||
       (s.color!==undefined&&!/^#[a-f0-9]{6}$/i.test(s.color))||
       (s.fit!==undefined&&!['meet','slice'].includes(s.fit)))throw Error('Espaço de conteúdo inválido ou duplicado.');
    ids.add(s.id);
  }
}
function contentSlots(layers,svg,element){
  const setters=new Map();
  layers.forEach(({slot:s},i)=>{
    if(!s)return;
    const group=svg.querySelector('#part'+i);
    const [x,y,width,height]=s.box;
    const id='slot-clip-'+i;
    const clip=element('clipPath',svg.querySelector('defs')||element('defs',svg,{}),{id});
    element('rect',clip,{x,y,width,height,rx:s.radius||0});
    const frame=element('g',group,{'clip-path':'url(#'+id+')','data-slot':s.id});
    const image=s.type==='image';
    const node=image?element('image',frame,{x,y,width,height,preserveAspectRatio:'xMidYMid '+(s.fit||'slice')}):
      element('text',frame,{x:x+width/2,y:y+height/2,'text-anchor':'middle','dominant-baseline':'central',
        'font-family':'sans-serif','font-weight':'bold',fill:s.color||'#241c45'});
    const set=value=>{
      if(value==null)value=s.initial;
      if(value!=null&&!slotValue(s,value))return false;
      if(image){
        if(value==null)node.removeAttribute('href');
        else node.setAttribute('href',value);
      }else{
        node.textContent=value??'';
        node.setAttribute('font-size',Math.min(height*.82,width/Math.max(1,node.textContent.length*.72)));
      }
      return true;
    };
    setters.set(s.id,set);
    set(null);
  });
  return (id,value)=>setters.get(id)?.(value)??false;
}

// A binding belongs to one shot. Measurements use the inverse SVG CTM so that
// scaling, rotation, letterboxing and scrolling need no ad-hoc pixel offsets.
function bindTarget(player,target,options,wake){
  if(!options||typeof options!=='object')return null;
  const anchor=options.anchor??[.5,.5];
  if(!jointPoint(anchor)||!anchor.every(n=>bounded(n,0,1)))return null;
  let el;
  try{el=typeof target==='string'?document.querySelector(target):target}catch{return null}
  if(!(el instanceof Element)||!el.isConnected)return null;
  const {svg,parts}=player;
  const resolve=name=>{
    if(Object.hasOwn(parts,name))return name;
    const list=Object.keys(parts).filter(k=>parts[k][0]===name);
    return list.length===1?list[0]:null;
  };
  const arm=resolve(options.arm),hand=resolve(options.hand);
  const reach=options.reach;
  const pointing=options.hand!==undefined||options.arm!==undefined;
  if(pointing&&(!hand||!arm||!player.canPoint(arm,hand)||!bounded(reach,.01,8192)))return null;
  let status='ausente',closed=false,last='';
  const scope=new AbortController(),signal=scope.signal;
  const resize=new ResizeObserver(refresh),changes=new MutationObserver(refresh);
  const ancestors=new Set();
  for(const start of [el,svg.getRootNode().host||svg]){
    for(let n=start;n;n=n.parentElement){
      if(ancestors.has(n))continue;
      ancestors.add(n);
      resize.observe(n);
      changes.observe(n,{attributes:true,attributeFilter:['style','class','hidden'],childList:true});
    }
  }
  window.addEventListener('scroll',refresh,{capture:true,passive:true,signal});
  window.addEventListener('resize',refresh,{signal});
  for(const type of ['transitionrun','transitionend','animationstart','animationend'])
    document.addEventListener(type,e=>{if(ancestors.has(e.target))refresh()},{capture:true,signal});
  function refresh(){
    if(closed)return;
    const box=el.getBoundingClientRect(),m=svg.getScreenCTM();
    const stamp=[box.left,box.top,box.width,box.height,m?.a,m?.b,m?.c,m?.d,m?.e,m?.f,el.isConnected].join();
    if(stamp!==last||moving()){last=stamp;wake()}
  }
  function moving(){
    return !closed&&[...ancestors].some(n=>n.getAnimations().some(a=>a.playState==='running'));
  }
  function measure(){
    const box=el.getBoundingClientRect(),matrix=svg.getScreenCTM();
    if(!el.isConnected||!matrix||!box.width||!box.height){
      player.focus();player.aimAt(null);status='ausente';return;
    }
    const pt=new DOMPoint(box.left+box.width*anchor[0],box.top+box.height*anchor[1]).matrixTransform(matrix.inverse());
    if(!Number.isFinite(pt.x+pt.y)){status='ausente';player.aimAt(null);player.focus();return}
    player.focus((pt.x-320)/160,(pt.y-215)/120);
    status='ok';
    if(pointing)player.aimAt({arm,hand,reach,point:[pt.x,pt.y],limit:()=>{status='fora-do-alcance'}});
  }
  function stop(){
    closed=true;scope.abort();resize.disconnect();changes.disconnect();player.focus();player.aimAt(null);
  }
  return {measure,stop,moving,status:()=>status};
}

// All channels sample a common scene time. A live impulse has a separate clock.
// No cue relies on a timeout. Seeking reconstructs a pose directly.
const motionDefaults={body:'auto',fx:'auto',height:36,air:22,at:0,amount:100,count:18,gravity:100,direction:0,velocity:100,lifetime:104};
const bodyNames={auto:'Automático',jump:'Salto',nod:'Concordar',recoil:'Recuar',float:'Suspenso',off:'Sem impulso'};
const fxNames={auto:'Automático',shine:'Brilhos',confetti:'Confetes',hearts:'Corações',dust:'Poeira',water:'Água',powder:'Pó colorido',fireworks:'Fogos',wind:'Vento',off:'Nenhum'};
const moods={free:'Livre',happy:'Feliz',curious:'Curioso',doubt:'Desconfiado',sad:'Triste',sleep:'Com sono',surprise:'Surpresa',thinking:'Pensativo'};
const looks={cursor:'Cursor',left:'Esquerda',front:'Frente',right:'Direita',up:'Acima',down:'Abaixo'};
const ranges={height:[6,48],air:[12,40],at:[0,78],amount:[10,100],count:[1,40],gravity:[-100,200],direction:[-180,180],velocity:[10,200],lifetime:[15,300]};
function validMotion(config){
  if(!config||typeof config!=='object'||Array.isArray(config))return false;
  return Object.entries(config).every(([k,v])=>{
    if(k==='body'||k==='fx')return typeof v==='string'&&Object.hasOwn(k==='body'?bodyNames:fxNames,v);
    return Object.hasOwn(ranges,k)&&Number.isFinite(v)&&v>=ranges[k][0]&&v<=ranges[k][1];
  });
}
function liveShot(project,shot){
  if(!shot)return null;
  const live=project.live||{};
  return {...shot,mood:live.mood||shot.mood,look:live.look||shot.look,motion:{...shot.motion,...live.motion}};
}
// body, effect, takeoff as a fraction of the scene, horizontal source of the effect.
const accents={
 confirmed:['jump','shine',.51,474],conflict:['recoil','off',.46,474],
 celebrate:['jump','confetti',.23],paint:['off','shine',.74,482],
 stamp:['nod','shine',.51],send:['off','shine',.52,486],return:['recoil','off',.67],
 water:['off','shine',.52],bloom:['nod','shine',.39],droop:['off','off',.36],
 wink:['off','hearts',.39],wave:['off','off',.36],laugh:['off','hearts',.31]
};
function motionPlan(shot){
  const opts={...motionDefaults,...shot.motion};
  const [b,f,cue,cx]=Object.hasOwn(accents,shot.action)?accents[shot.action]:['off','off',.32];
  const duration=shot.duration||2;
  const at=(opts.at?opts.at/100:cue)*duration;
  return {...opts,body:opts.body==='auto'?b:opts.body,fx:opts.fx==='auto'?f:opts.fx,
    at,duration,cx:cx??320,cy:cx?205:175};
}
function sampleMotion(plan,seconds){
  const time=seconds-plan.at;
  // The 6-frame anticipation and 22-interval flight are measured in 60 Hz units.
  // Compress only when a short scene would cut off the landing.
  const k=Math.max(.001,Math.min(1,(plan.duration-plan.at)*60/(plan.air+16),plan.at*10));
  const f=time*60/k, amp=plan.height/36;
  const after=f-plan.air;
  let y=0,tilt=0,squash=0,air=0,follow=0;
  if(plan.body==='jump'){
    air=arc(f,0,plan.air);
    const prep=windowed(f,-6,-2,-1,0),hit=windowed(after,-.01,2,2.6,7);
    const recover=arc(after,6,13);
    squash=amp*(.072*prep-.033*arc(f,0,plan.air*.55)+.081*hit-.015*recover);
    y=-plan.height*air;
    follow=amp*(-.48*prep+arc(f,2,plan.air+3)-.69*arc(after,1,10)+.19*arc(after,9,16));
  }else if(plan.body==='nod'){
    const down=windowed(f,-5,4,5,14),up=arc(f,12,24);
    tilt=(6*down-2*up)*amp;squash=(.054*down-.016*up)*amp;follow=arc(f,1,17);
  }else if(plan.body==='recoil'){
    tilt=amp*(-7*arc(f,-1,15)+2.3*arc(f,14,26));
    squash=amp*(.051*arc(f,0,10)-.02*arc(f,9,20));follow=-arc(f,1,18);
  }else if(plan.body==='float'){
    const t=seconds/plan.duration;
    y=-plan.height*windowed(t,0,.28,.66,1)*(.8+.15*wave(t,.17,.83,1.4));
    tilt=3*wave(t,0,1)*Math.sin(t*Math.PI);follow=-y/plan.height;
  }
  const fxT=clamp(time/Math.max(.001,Math.min(plan.lifetime/100,plan.duration-plan.at)));
  return {y,tilt,squash,air,follow,fxT};
}
// Expression is deliberately independent of the moving body and of gaze.
function facialPose(mood,neutral){
  const [happy,open,oh,eyelid,brow,curl,chin]=neutral;
  switch(mood){
    case 'happy':return [1,1,0,1,-3,1,-3];
    case 'curious':return [0,.02,0,1.04,-10,.88,7];
    case 'doubt':return [0,0,0,.72,11,.32,-5];
    case 'sleep':return [0,0,0,.29,0,.48,6];
    case 'sad':return [0,0,0,.81,-8,-.65,6];
    case 'surprise':return [0,0,1,1.12,-7,1,-4];
    case 'thinking':return [0,0,0,.91,5,.53,-6];
    default:return [happy,open,oh,eyelid,brow,curl,chin];
  }
}
// All possible elements are allocated before sampling for CSS exports.
function effects(svg,element,recording,clips){
  const group=element('g',svg,{'data-channel':'effects'});
  const colors=['#ee5479','#8457ee','#ffa824','#10ae9e','#ec66ac','#5298e5'];
  function build(key){
    const root=element('g',group,{'data-effect':key,opacity:0});
    const items=Array.from({length:40},(_,i)=>{
      const color=colors[i%colors.length];
      const shapes={
        confetti:['rect',{x:-3,y:-6,width:6,height:12,rx:2,fill:color}],
        hearts:['path',{d:'M0 9 C-25 -7 -6 -17 0 -7 C6 -17 25 -7 0 9Z',fill:i%2?'#ee508b':'#fc8db2'}],
        shine:['path',{d:'M0 -14 Q1 -2 11 0 Q1 2 0 14 Q-1 2 -11 0 Q-1 -2 0 -14Z',fill:['#ffb626','#fff','#ff78ac'][i%3]}],
        wind:['rect',{x:-27,y:-1.8,width:54,height:3.6,rx:1.8,fill:i%2?'#87dbf7':'#bcddff'}],
        dust:['circle',{r:8+i%5,fill:'#d5a77c'}],
        powder:['circle',{r:7+i%6,fill:color}],
        water:['path',{d:'M0 -10 Q12 6 0 7 Q-12 6 0 -10',fill:i%2?'#20b8fe':'#54e3eb'}],
        fireworks:['rect',{x:0,y:-2,width:15,height:4,rx:2,fill:i%3?color:'#ffc548'}]
      };
      const [tag,attrs]=shapes[key];
      return element(tag,root,{...attrs,opacity:0});
    });
    return {root,items};
  }
  const sets=new Map();
  const get=key=>{
    if(!sets.has(key))sets.set(key,build(key));
    return sets.get(key);
  };
  if(recording)for(const shot of clips){
    const {fx}=motionPlan(shot);
    if(fx!=='off')get(fx);
  }
  let active;
  return function draw(plan,t,amount=1){
    const next=t>0&&t<1&&amount>0&&plan.fx!=='off'?get(plan.fx):null;
    if(active!==next){if(active)fade(active.root,0);active=next}
    if(!active)return;
    fade(active.root,amount);
    const {cx,cy,fx}=plan;
    const count=Math.round(plan.count),d=plan.direction*Math.PI/180;
    active.items.forEach((node,i)=>{
      if(i>=count){fade(node,0);return}
      const u=clamp((t-(i%4)*.047)/.84);
      const phi=i*2.39996,side=i%2?-1:1;
      let x,y,angle,scale=1,opacity=1;
      if(fx==='confetti'){
        const a=i/Math.max(1,count-1)*Math.PI;
        x=Math.cos(a)*(210+(i%3)*11)*u;
        y=53-(74+Math.sin(a)*102+i%4*9)*4*u*(1-u)+137*u;
        angle=i*39+u*550;scale=.86+.21*Math.sin(17*u+i);
      }else if(fx==='shine'){
        const r=(cx===320?115:55)+46*(1-(1-u)**3);
        x=Math.cos(phi)*r;y=Math.sin(phi)*r*.8-18*u;
        scale=(.6+.24*(i%3))*Math.sin(Math.PI*u);angle=25*wave(u,0,1);
      }else if(fx==='hearts'){
        x=side*(73+i%3*23+20*Math.sin(i+u*3));
        y=42-(101+17*(i%4))*u;angle=side*(9+12*Math.sin(4*u+i));scale=.67+i%3*.25;
      }else if(fx==='wind'){
        x=260-520*u;y=55+92*Math.sin(phi);angle=-5;scale=.35+(i%4)*.28;
      }else if(fx==='water'){
        x=side*(84+(60+20*(i%6))*u);
        y=158-(65+i%5*18)*4*u*(1-u)+46*u;angle=side*(23+122*u);scale=.6+i%4*.18;
      }else if(fx==='dust'){
        x=side*(78+(65+i%5*15)*u);y=159-(24+12*(i%5))*u;
        scale=.4+u*1.8;angle=0;opacity=.48;
      }else{
        const powder=fx==='powder',r=(1-(1-u)**3)*(70+13*(i%6));
        x=side*(powder?102:133)+r*Math.cos(phi);
        y=(powder?40:-25)+r*Math.sin(phi)*.75+55*u*u;
        scale=powder?.65+u*1.4:1.2-u;opacity=powder?.64:1;angle=phi*180/Math.PI;
      }
      const dist=plan.velocity/100;
      const X=cx+(x*Math.cos(d)-y*Math.sin(d))*dist;
      const Y=cy+(x*Math.sin(d)+y*Math.cos(d))*dist+(plan.gravity-100)*u*u;
      transform(node,translate(X,Y)+rotate(angle+plan.direction)+' scale('+number(scale)+')');
      fade(node,windowed(u,0,.10,.62,1)*plan.amount/100*opacity);
    });
  };
}

// Normalized times keep the choreography intact when the scene is retimed.
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=n=>clamp(n)**2*(3-2*clamp(n));
const ease=(a,b,t)=>smooth((t-a)/(b-a));
const windowed=(t,a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t));
const tau=Math.PI*2;
const wave=(t,a,b,count=1)=>Math.sin(clamp((t-a)/(b-a))*tau*count);
const arc=(t,a,b)=>{const u=clamp((t-a)/(b-a));return 4*u*(1-u)};
const number=n=>Number(n.toFixed(3));
const translate=(x,y)=>'translate('+number(x)+' '+number(y)+')';
const rotate=(a,x=0,y=0)=>'rotate('+number(a)+' '+x+' '+y+')';
const attr=(el,name,v)=>{if(el && el.getAttribute(name)!==String(v))el.setAttribute(name,v)};
const transform=(el,v)=>attr(el,'transform',v);
const fade=(el,v)=>attr(el,'opacity',number(clamp(v)));
function interpolate(points,t) {
  let next=points.findIndex(p=>p.t>=t);
  if(next<0) return points.at(-1);
  if(next===0) return points[0];
  const a=points[next-1],b=points[next];
  // Monotone cubic interpolation keeps a moving part in motion through intermediate poses.
  const span=b.t-a.t,u=clamp((t-a.t)/span);
  const value=(p,key)=>p[key]??100;
  function tangent(i,key) {
    if(i<=0||i>=points.length-1)return 0;
    const left=points[i-1],mid=points[i],right=points[i+1];
    const l=(value(mid,key)-value(left,key))/(mid.t-left.t),r=(value(right,key)-value(mid,key))/(right.t-mid.t);
    return l*r>0?2*l*r/(l+r):0;
  }
  const result={};
  const progress=a.curve?bezierTime(u,a.curve):null;
  for(const key of ['x','y','angle','scale','alpha','sx','sy','reveal']) {
    if(a[key]==null&&b[key]==null)continue;
    if(progress!=null){result[key]=value(a,key)+(value(b,key)-value(a,key))*progress;continue}
    result[key]=value(a,key)+(value(b,key)-value(a,key))*smooth(u)
      +span*u*(1-u)*((1-u)*tangent(next-1,key)-u*tangent(next,key));
  }
  return result;
}
const basePose=()=>({x:0,y:0,angle:0,scale:100,alpha:100});
const axes={
  fox:{animal:['Corpo',320,367],head:['Cabeça',320,222],armFar:['Pata direita',354,249],armNear:['Pata esquerda',278,249],tail:['Cauda',284,320],cap:['Boné',320,128],bag:['Bolsa',279,267]},
  lume:{animal:['Frasco',320,350],book:['Agenda',0,0],sample:['Amostra',0,0],brush:['Pincel',0,0]}
};
function reaction(project,index){
  const event=project.events?.[index];
  if(!event)return;
  const shot=project.custom.find(s=>s.action===event.action)||event.shot;
  return {...shot,...event.settings,...(event.markers?{markers:event.markers}:{})};
}
function engine(stage,project,art,recording=false) {
  const kind=project.kind;
  const isFox=kind==='fox',isLume=kind==='lume';
  const ns='http://www.w3.org/2000/svg';
  const element=(tag,parent,attrs)=>{
    const node=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs))attr(node,key,value);
    parent.append(node);
    return node;
  };
  stage.replaceChildren();
  let svg;
  const cuts=new Map();
  if(isLume||isFox) {
    stage.innerHTML=art;
    svg=stage.querySelector('svg');
  } else {
    svg=element('svg',stage,{viewBox:'0 0 640 430'});
    const vector=project.vector?readVector(project.vector):null;
    if(vector)svg.append(...vector.defs);
    const masks=element('defs',svg,{});
    const body=element('g',svg,{id:'animal'});
    project.layers.forEach((layer,i)=>{
      const part=element('g',body,{id:'part'+i,opacity:layer.hidden?0:1});
      // The artwork stays still under a moving edge, independently of the character.
      if(layer.curtain){
        const mask=element('clipPath',masks,{id:'edge-'+i,clipPathUnits:'userSpaceOnUse'});
        const window=element('rect',mask,{x:0,y:-480,width:1280,height:1400});
        cuts.set('part'+i,window);
        attr(part,'clip-path','url(#edge-'+i+')');
      }
      if(vector)part.append(vector.pieces[i].node);
      else element('image',part,{href:layer.src,x:160,y:55,width:320,height:320,preserveAspectRatio:'xMidYMid meet'});
    });
  }
  const slot=contentSlots(project.layers,svg,element);
  const nodes=Object.fromEntries([...svg.querySelectorAll('[id]')].map(el=>[el.id,el]));
  const strokes=[nodes.stroke,nodes.stroke2,nodes.stroke3];
  function paint(amount){
    strokes.forEach((stroke,i)=>{
      const u=clamp(amount-i);
      fade(stroke,ease(0,.02,u));attr(stroke,'stroke-dashoffset',1-u);
    });
  }
  for(const path of [...strokes,nodes.paintCheck,nodes.cross])if(path)attr(path,'stroke-dasharray','1');
  const pupils=[...svg.querySelectorAll(isFox?'.iris':'.pupil')];
  const eyes=[...svg.querySelectorAll('.eye')];
  const shadow=element('ellipse',svg,{cx:320,cy:isLume?352:369,rx:isFox?109:97,ry:9,fill:'#483045',opacity:'.13'});
  svg.insertBefore(shadow,svg.firstChild);
  // The parent follows ground contact. Artwork retains its own tracks and pivots.
  const root=element('g',nodes.animal.parentNode,{'data-channel':'body'});
  nodes.animal.before(root);root.append(nodes.animal);
  const drawFX=effects(svg,element,recording,project.clips);
  let lastBody=null,carry=null,bookState=0,bookFrom=0,carryTime=0;

  const blush=svg.querySelector('.blush'),mouth=svg.querySelector('.mouth-pose');
  const smileL=svg.querySelector('.smile'),roundL=svg.querySelector('.round');
  const openEyes=eyes.map(eye=>eye.querySelector('.opened')),shutEyes=eyes.map(eye=>eye.querySelector('.closed'));
  let liveBody=null,liveFX=null,point=null,face=[],aimX=0,aimY=0,tracking=false;
  function pulse(channel,id,options={}){
    const body=channel==='body';
    if(reduced.matches)return false;
    if(typeof id!=='string'||!validMotion(options)||!Object.hasOwn(body?bodyNames:fxNames,id)||id==='auto')return false;
    const plan=motionPlan({action:'pulse',duration:Math.max(1.32,.1+(options.lifetime||0)/100),motion:{...options,[channel]:id}});
    plan.at=.1;
    const cue={plan,age:0};
    if(body){
      if(lastBody){carry=lastBody;carryTime=0}
      liveBody=cue;
    }else liveFX=cue;
    return true;
  }
  function clear(){liveBody=liveFX=point=null;face=[];prevAction=null;lastBody=carry=null;bookState=bookFrom=0}
  function focus(x,y){point=Number.isFinite(x)&&Number.isFinite(y)?[clamp(x,-1,1),clamp(y,-1,1)]:null}
  const original=new Map();
  for(const node of Object.values(nodes))original.set(node,[node.getAttribute('transform')||'',node.getAttribute('opacity')??'1']);
  const parts=kind==='custom'?Object.fromEntries([['animal',['Conjunto',320,215]],...project.layers.map((l,i)=>['part'+i,[l.name,l.px,l.py]])]):axes[kind];
  const layers=kind==='custom'?project.layers:[];
  const order=rigOrder(layers);
  const byPins=new WeakMap();
  const articulated=layers.some(l=>l.span);
  const world={},visibility={};
  let targetX=0,targetY=0,x=0,y=0,clock=0;
  let prevAction,lastT=0,transition=1,prior=[],last=[],lastTracks={};
  const reduced=recording?{matches:false}:matchMedia('(prefers-reduced-motion: reduce)');
  function aim(event){
    tracking=true;
    const box=svg.getBoundingClientRect();
    targetX=clamp((event.clientX-box.left-box.width*.5)/(box.width*.35),-1,1);
    targetY=clamp((event.clientY-box.top-box.height*.42)/(box.height*.4),-1,1);
  }
  stage.onpointermove=aim;
  stage.onpointerleave=stage.onpointercancel=()=>{tracking=false;targetX=targetY=0};
  let pointing=null;
  function canPoint(arm,hand){
    const a=layers[+arm.slice(4)],h=layers[+hand.slice(4)];
    return !!(a?.span?.to===hand&&h&&!h.span&&(h.parent||'')===(a.parent||''));
  }
  function reachPoint(){
    const arm=layers[+pointing.arm.slice(4)];
    const basis=arm.parent?poseMatrix(nodes[arm.parent]):new DOMMatrix();
    const toStage=poseMatrix(root).multiply(poseMatrix(nodes.animal)).multiply(basis);
    const [x,y]=xy(toStage.inverse(),pointing.point);
    const dx=x-arm.px,dy=y-arm.py,length=Math.hypot(dx,dy);
    const max=Math.min(pointing.reach,arm.span.range?.[1]??Infinity);
    const ratio=Math.min(1,max/(length||1));
    if(ratio<1)pointing.limit();
    return {point:arm.span.point,at:xy(toStage,[arm.px+dx*ratio,arm.py+dy*ratio])};
  }
  function render(shot,t,dt=0,precise=false) {
    const ground=isLume?350:isFox?367:project.ground||374;
    const action=shot.action;
    const plan=motionPlan(shot);
    const timeline=sampleMotion(plan,t*plan.duration);
    if(precise||reduced.matches){liveFX=liveBody=null}
    if(liveBody&&(liveBody.age+=dt)>=liveBody.plan.duration)liveBody=null;
    if(liveFX&&(liveFX.age+=dt)>=liveFX.plan.duration)liveFX=null;
    const impulse=liveBody?sampleMotion(liveBody.plan,liveBody.age):timeline;
    const physical=reduced.matches?{y:0,tilt:0,squash:0,air:0,follow:0}:impulse;
    const changed=prevAction!==action||(t+0.05<lastT&&action!=='schedule');
    if(precise||reduced.matches){carry=null;bookFrom=0}
    else if(changed){
      bookFrom=bookState;
      if(!liveBody&&lastBody){carry=lastBody;carryTime=0}
    }
    if(carry){
      carryTime+=dt;
      const u=smooth(carryTime/.1);
      for(const key of ['y','tilt','squash','air','follow'])physical[key]=carry[key]*(1-u)+physical[key]*u;
      if(u===1)carry=null;
    }
    lastBody=physical;

    const still=reduced.matches||precise;
    // Restore hidden layers before a different clip takes control.
    for(const key of Object.keys(lastTracks)){
      if(!parts[key]||key.startsWith('part'))continue;
      const group=nodes[key], [tr,opacity]=original.get(group);
      transform(group,tr);attr(group,'opacity',opacity);
    }
    lastTracks={...(shot.tracks||{})};
    clock+=dt;
    const look=shot.look||'cursor';
    const mood=shot.mood||'free';
    if(still){transition=1;prior=[]}
    else if(changed){
      prior=last;transition=0;
    }
    prevAction=action;lastT=t;
    transition=clamp(transition+dt/.16);
    const blend=smooth(transition);
    last=[];
    function mix(...values){
      const offset=last.length;
      const result=values.map((v,i)=>blend===1||prior[offset+i]===undefined?v:prior[offset+i]*(1-blend)+v*blend);
      last.push(...result);return result;
    }
    const sway=still?0:Math.sin(clock*2.45);
    const phase=(clock+(Number.isFinite(project.blinkOffset)?project.blinkOffset:0))%4.3;
    const blink=still?0:windowed(phase,2.84,2.92,2.948,3.065);
    const desired=look==='cursor'?[still?0:targetX,still?0:targetY]:
      [{left:-1,right:1}[look]||0,{up:-1,down:1}[look]||0];
    let gx=desired[0],gy=desired[1];
    let happy=0,open=0,oh=0,eyelid=1,brow=0,curl=1,chin=0;
    function expression(){
      const f=facialPose(mood,[happy,open,oh,eyelid,brow,curl,chin]);
      // Ease only these seven channels. The flight clock is never rewound.
      const u=still||!face.length?1:1-Math.exp(-dt*23);
      face=f.map((v,i)=>u===1?v:face[i]+(v-face[i])*u);
      [happy,open,oh,eyelid,brow,curl,chin]=face;
      if(look==='cursor'&&!tracking){
        if(mood==='thinking'){gx=-.68;gy=-.81}
        else if(mood==='sad')gy=.64;
      }
      if(point&&(!precise||pointing))[gx,gy]=point;
      const smoothLook=still?1:1-Math.exp(-dt*20);
      aimX+=(clamp(gx,-1,1)-aimX)*smoothLook;
      aimY+=(clamp(gy,-1,1)-aimY)*smoothLook;
      gx=x=aimX;gy=y=aimY;
    }
    const strength=windowed(t,0,.16,.8,1);
    let dx=0,dy=0,lean=0,bag=0,tail=0,far=0,near=0,cap=0,ear=0,walk=0;
    let crouch=0;
    const custom=shot.tracks;
    const turn=(a,b)=>{if(look==='cursor'&&!tracking){gx=a;gy=b}};
    if(!custom && action==='wave'){
      const hi=windowed(t,.06,.29,.73,.97);
      far=(-75+wave(t,.25,.78,3)*19)*hi;
      chin+=9*hi;lean=-4*hi;tail=16*wave(t,.08,.95,2);
      open=Math.max(open,hi);ear=hi*9;
    }
    if(!custom && action==='laugh'){
      const beat=wave(t,.1,.9,3)*strength;
      happy=Math.max(strength,happy);open=Math.max(strength,open);
      chin+=beat*6-8*strength;dy=beat*6;ear=beat*15;near=beat*9+strength*17;
      far=-24*strength+beat*9;tail=beat*11;lean=3*beat;
    }
    if(!custom && action==='celebrate'){
      far=-75*strength;near=67*strength;happy=strength;open=strength;
      lean=wave(t,.13,.9)*5;tail=physical.air*24;
    }
    if(!custom&&action==='listen'){
      const side=wave(t,.08,.9)*strength;
      chin+=side*14;ear=side*27;tail=side*11;lean=side*4;
      brow=side*9;turn(side,-.32*strength);
      oh=Math.max(oh,strength*.86);
    }
    if(!custom&&action==='stamp'){
      const active=windowed(t,.12,.35,.76,.97);
      const hit=windowed(t,.43,.51,.55,.68);
      chin+=active*8;lean=4*active;near=-47*active;far=active*23;
      turn(0,.95*active);dy=hit*11;cap=-hit*5;happy=hit;
      transform(nodes.mail,translate(328,284-hit*9)+rotate(-7+hit*8)+' scale('+(1+.18*active)+')');
      fade(nodes.mail,active);
      fade(nodes.seal,ease(.495,.53,t));
      transform(nodes.note,translate(328+38*(1-hit),239+hit*41)+rotate(19*(1-hit))+' scale(.88)');
      fade(nodes.note,windowed(t,.21,.39,.64,.78));
    }
    if(isFox) {
      if(action!=='stamp'||custom){fade(nodes.mail,0);fade(nodes.note,0);fade(nodes.seal,1)}
      fade(nodes.mailbox,0);
      if(!custom&&(action==='send'||action==='return')){
        const bounced=action==='return';
        const work=windowed(t,.02,.27,.77,.99);
        const fetch=windowed(t,.015,.145,.21,.32);
        const flight=ease(.29,.51,t), reverse=bounced?ease(.535,.78,t):0;
        const catchIt=bounced?windowed(t,.55,.69,.84,.99):0;
        const reach=windowed(t,.16,.29,.41,.56);
        const stride=wave(t,.04,.27,2)+wave(t,.77,.985,2);
        walk=19*stride;dy=-Math.abs(stride)*5;dx=-45*work;
        lean=fetch*-6+reach*5-catchIt*5;chin+=-fetch*10+reach*6+catchIt*7;
        near=-34*fetch+stride*10;far=-reach*83-catchIt*67;tail=-11*work+stride*9;ear=19*catchIt;
        turn(work-1.3*fetch,.9*fetch-.55*Math.sin(Math.PI*flight)+.32*catchIt);
        const mailbox=windowed(t,.01,.17,.845,1);
        fade(nodes.mailbox,mailbox);transform(nodes.mailbox,translate(38*(1-mailbox),0));
        transform(nodes.flag,rotate(86*(1-ease(.47,.58,t))+(bounced?86*ease(.59,.78,t):0),527,223));
        const hand=ease(.14,.32,t);
        const mx=248+112*hand+118*flight-141*reverse;
        const my=297-53*hand-34*flight-93*Math.sin(Math.PI*flight)+54*reverse-65*Math.sin(Math.PI*reverse);
        const size=.92-.60*flight+.62*reverse;
        transform(nodes.mail,translate(mx,my)+rotate(15-26*hand+25*flight-36*reverse)+' scale('+size+')');
        fade(nodes.mail,windowed(t,.105,.19,bounced?.82:.485,bounced?.93:.525));
        if(bounced){oh=Math.max(oh,catchIt);brow=-10*catchIt;curl-=1.4*catchIt}
        else {happy=Math.max(happy,windowed(t,.53,.61,.74,.85));open=Math.max(open,happy)}
      }
      [gx,gy,happy,open,oh,eyelid,brow,curl,chin,dx,dy,lean,bag,tail,far,near,cap,ear,walk,crouch]=mix(gx,gy,happy,open,oh,eyelid,brow,curl,chin,dx,dy,lean,bag,tail,far,near,cap,ear,walk,crouch);
      expression();
      ear+=11*physical.follow;tail+=15*physical.follow;
      bag+=8*physical.follow;cap-=3.5*physical.follow;
      const raise=clamp((-far-12)/40);
      transform(nodes.legL,rotate(walk,291,306));transform(nodes.legR,rotate(-walk,347,306));
      transform(nodes.tail,rotate(tail+5*sway,290,329));
      transform(nodes.armNear,translate(278,249)+rotate(near+2*sway)+' scale('+(1+clamp(near/62)*.8)+' 1) translate(-278 -249)');
      // A curved elbow brings the raised paw around the cheek.
      const px=393+raise*(64+.79*(far+75)),py=292-raise*(62-.45*(far+75));
      attr(nodes.armFar.firstElementChild,'d','M354 249 Q'+(388+45*raise)+' '+(248+48*raise)+' '+px+' '+py);
      transform(nodes.armFar.lastElementChild,translate(px,py)+rotate(raise*(-174+1.4*(far+75))));
      transform(nodes.armFar,rotate(far>0?far:0-2*sway,354,249));
      transform(nodes.earL,rotate(ear+2*sway));transform(nodes.earR,rotate(-ear-2*sway));
      transform(nodes.cap,translate(0,cap));transform(nodes.bag,rotate(bag+walk*.3,272,269));
      transform(nodes.torso,translate(0,crouch+sway*1.8));
      transform(nodes.head,translate(gx*3,gy*1.5+sway)+rotate(chin+gx*3,320,223));
      transform(nodes.face,translate(gx*5,gy*2));
      transform(nodes.browL,translate(0,brow*.42)+rotate(brow,273,149));
      transform(nodes.browR,translate(0,-brow*.42)+rotate(-brow,367,149));
      const lids=Math.max(.03,eyelid*(1-blink)*(1-happy));
      for(const side of ['L','R']){
        const eye=nodes['eye'+side];
        transform(eye,translate(side==='L'?273:367,178)+' scale(1 '+lids+')');
        fade(eye,1-happy);fade(nodes['happy'+side],happy);
      }
      pupils.forEach(el=>transform(el,translate(gx*4.4,gy*3)));
      fade(nodes.laugh,open*(1-oh));fade(nodes.oh,oh);fade(nodes.smile,(1-open)*(1-oh));
      transform(nodes.smile,'translate(320 211) scale(1 '+curl+') translate(-320 -211)');
    }
    if(isLume){
      for(const part of ['book','brush','sample'])fade(nodes[part],0);
      bookState=0;
      if(!custom&&['schedule','confirmed','conflict'].includes(action)){
        const book=bookState=Math.max(bookFrom*(1-ease(.78,1,t)),windowed(t,.02,.21,.83,1));
        const scan=action==='schedule';
        const good=action==='confirmed';
        const stance=Math.max(strength,bookFrom*(1-ease(.78,1,t)));
        dx=-79*stance;
        lean=4*stance;
        const scanLine=scan?Math.sin(t*tau*2):0;
        turn(.95*strength,scan?scanLine*.68:strength*.2);
        transform(nodes.book,translate(478,215+25*(1-book))+rotate(4*book));
        fade(nodes.book,book);
        const finish=windowed(t,.49,.56,.75,.87);
        const mark=ease(.29,.5,t);
        fade(nodes.slot,scan?1:1-ease(.20,.28,t));
        transform(nodes.slot,translate(0,29*(1+scanLine)));
        for(const id of ['paintCheck','cross']){
          fade(nodes[id],!scan&&good===(id==='paintCheck')?1:0);
          attr(nodes[id],'stroke-dashoffset',1-(good?mark:ease(.37,.49,t)));
        }
        if(!scan){
          // Follow the actual polyline by length. The bristles lead the ink by zero pixels.
          const a=Math.hypot(31,32), b=Math.hypot(55,69),d=mark*(a+b);
          const rx=d<a?-41+31*d/a:-10+(d-a)*55/b;
          const ry=d<a?12+32*d/a:44-(d-a)*69/b;
          const approach=windowed(t,.12,.29,good?.5:.31,good?.62:.46);
          const tipX=good?rx:-41,tipY=good?ry:12;
          const angle=4*Math.PI/180;
          const bx=478+tipX*Math.cos(angle)-tipY*Math.sin(angle)+54*(1-approach);
          const by=215+tipX*Math.sin(angle)+tipY*Math.cos(angle)-49*(1-approach);
          const ink=windowed(t,.12,.235,good?.525:.32,good?.635:.46);
          transform(nodes.brush,translate(bx,by)+rotate(30-12*approach)+' scale(.77)');
          fade(nodes.brush,ink);
          turn(.91*strength,clamp((by-213)/69,-.86,.86)*strength);
          if(good){happy=finish;open=finish;lean-=finish*6}
          else{oh=finish;turn((.9-.51*finish)*strength,.5*finish);brow=-8*finish}
        }
      }
      if(!custom&&action==='paint'){
        const active=windowed(t,.01,.19,.84,1);
        dx=-80*active;lean=5*active;
        const p=ease(.2,.75,t)*3, pass=Math.min(2,Math.floor(p));
        const brushX=455+26*(ease(.87,1.13,p)+ease(1.87,2.13,p)),bristleY=218+(pass===1?1:-1)*59*Math.cos(Math.PI*(p-pass));
        fade(nodes.sample,active);transform(nodes.sample,translate(481,218+14*(1-active))+rotate(0));
        fade(nodes.brush,windowed(t,.08,.21,.75,.87));
        transform(nodes.brush,translate(brushX,bristleY)+rotate(28));
        paint(p);
        turn(active*.9,active*(bristleY-215)/80);
        happy=Math.max(happy,windowed(t,.74,.82,.87,1));
      }
      if(!custom&&action==='wink'){lean=-7*strength;chin=6*strength}
      if(!custom&&action==='listen')lean=chin;
      let wink=action==='wink'?strength:0;
      [gx,gy,happy,open,oh,eyelid,curl,dx,dy,lean,wink]=mix(gx,gy,happy,open,oh,eyelid,curl,dx,dy,lean,wink);
      expression();
      transform(mouth,translate(643+chin*.95,864+oh*10)+rotate(-chin*.72));
      fade(blush,happy*.64+wink*.38);
      const lid=Math.max(.02,(1-blink)*eyelid*(1-happy)*.88);
      eyes.forEach((eye,i)=>{
        const side=i===1?-1:1;
        const height=Math.max(.02,lid*(1-side*brow*.007)*(i?1-wink:1));
        transform(eye,translate(i?766:478,716+side*brow*.83-oh*5));
        const mix=ease(.05,.28,height);
        transform(openEyes[i],'scale(1 '+height+')');
        fade(openEyes[i],mix);fade(shutEyes[i],1-mix);
        transform(pupils[i],translate(96+gx*19,130+gy*20)+' scale(1 '+1/height+')');
      });
      const smile=smileL;
      transform(smile,'scale('+(.8+open*.32)+' '+(.78*curl+open*.4)+')');
      fade(smile,1-oh);fade(roundL,oh);
    }
    if(kind==='custom'&&!custom){
      if(action==='entry'){dx=-70*windowed(t,0,.18,.19,.52)+12*arc(t,.46,.74);dy=-27*arc(t,.18,.52);lean=-10*wave(t,0,.8)}
      if(action==='float'){dy=-28*arc(t,0,1);lean=5*wave(t,0,1)}
      if(action==='bow'){lean=14*strength;dy=9*strength}
    }
    if(kind==='custom'){[dx,dy,lean]=mix(dx,dy,lean);expression()}
    const z=physical.squash;
    const stretch=' scale('+number(1+z*.55)+' '+number(1-z)+')';
    transform(root,translate(320,ground+physical.y)+rotate(physical.tilt)+stretch+translate(-320,-ground));
    transform(nodes.animal,translate(dx,dy+crouch*.33+(isLume?1.4*sway:0))+rotate(lean,320,ground));
    transform(shadow,translate(320+dx,0)+' scale('+number(1+(dy+physical.y)/162)+' 1) translate(-320 0)');
    attr(shadow,'cy',ground+2);
    fade(shadow,kind==='custom'&&!project.shadow?0:.135+(dy+physical.y)*.0015);
    const fx=liveFX?.plan||plan;
    drawFX(fx,liveFX?sampleMotion(fx,liveFX.age).fxT:timeline.fxT,reduced.matches?0:1);
    const local={};
    for(const [key,[label,px,py]] of Object.entries(parts)){
      let lookAt='';
      if(key===project.gaze&&kind==='custom'){
        const h=Math.max(.085,eyelid*(1-blink)*(1-happy*.77));
        lookAt=translate(x*5,y*4)+translate(px,py)+rotate(chin*.4)+' scale(1 '+number(h)+')'+translate(-px,-py);
      }
      if(key===project.mouth&&kind==='custom'){
        const scaleY=oh>.1?1.5:curl*(1+.28*open);
        lookAt+=translate(px,py)+rotate(-chin*.65)+' scale('+number(1+.18*open-.43*oh)+' '+number(scaleY)+')'+translate(-px,-py);
      }
      if(key===project.follow&&kind==='custom'&&physical.follow){
        lookAt+=rotate(physical.follow*13,px,py);
      }
      if(kind==='custom'&&key!=='animal'){
        const layer=project.layers[+key.slice(4)];
        const current=custom?.[key]?interpolate(custom[key],t):{...basePose(),alpha:layer.hidden?0:100};
        const [ax,ay]=shot.pivots?.[key]||[px,py];
        // Keep whole turns in a track, but blend to the closest orientation on replay.
        const ai=last.length+2;
        if(blend<1&&prior[ai]!==undefined)prior[ai]+=360*Math.round((current.angle-prior[ai])/360);
        const [tx,ty,angle,size,alpha,cx,cy,sx,sy,shown]=mix(current.x,current.y,current.angle,current.scale,current.alpha,ax,ay,
          current.sx??100,current.sy??100,current.reveal??layer.reveal??100);
        if(cuts.has(key))transform(cuts.get(key),translate(320+layer.curtain*(.5-shown/100),0));
        const scale=' scale('+number(size*sx/10000)+' '+number(size*sy/10000)+')';
        local[key]={tx,ty,cx,cy,angle,scale,lookAt,alpha:alpha/100,offset:ai-2};
        continue;
      }
      if(!custom?.[key]){
        if(key.startsWith('part'))transform(nodes[key],lookAt);
        continue;
      }
      const pose=interpolate(custom[key],t),factor=pose.scale/100;
      const pivot=shot.pivots?.[key]||[px,py];
      const [ax,ay]=pivot;
      const group=nodes[key];
      if(isLume&&key==='book'){
        fade(nodes.slot,1);transform(nodes.slot,translate(0,29));
        fade(nodes.paintCheck,0);fade(nodes.cross,0);
      }
      if(isLume&&key==='sample')paint(3);
      transform(group,lookAt+translate(pose.x,pose.y)+translate(ax,ay)+rotate(pose.angle)+' scale('+factor+')'+translate(-ax,-ay)+original.get(group)[0]);
      fade(group,pose.alpha/100);
    }
    // Preserve z-order even when the parent is painted later in the file.
    const pins=shot.pins||[];
    if(pins.length&&!byPins.has(pins))byPins.set(pins,rigOrder(layers,pins));
    const active=new Map();
    for(const pin of pins)if(weightAt(pin,t)>0)active.set(pin.part,pin);
    // Layers are direct children of #animal even when their logical parents differ.
    // Transform free-standing targets from stage coordinates only once per frame.
    const stageToBody=active.size||pointing?poseMatrix(root).multiply(poseMatrix(nodes.animal)).inverse():null;
    for(const i of (pins.length?byPins.get(pins):order)){
      const key='part'+i,layer=layers[i],parent=layer.parent;
      const {tx,ty,cx,cy,angle,scale,lookAt,alpha}=local[key];
      visibility[key]=clamp(alpha)*(parent?visibility[parent]:1);
      fade(nodes[key],visibility[key]);
      if(!visibility[key]&&!articulated&&!pins.length)continue;
      if(layer.span){
        const basis=parent?poseMatrix(nodes[parent]):new DOMMatrix();
        world[key]=matrixText(spanPose(layer,basis,poseMatrix(nodes[layer.span.to]),layers));
        transform(nodes[key],world[key]);
        continue;
      }
      const lag=layer.spring&&!reduced.matches?secondary(layer,key,project,shot,t,physical):null;
      const extra=lag?' scale('+number(1-lag.z*.5)+' '+number(1+lag.z)+')':'';
      world[key]=(parent?world[parent]:'')+lookAt+translate(tx+(lag?.x||0),ty+(lag?.y||0))+
        translate(cx,cy)+rotate(angle+(lag?.angle||0)+(layer.basis||0))+scale+extra+
        (layer.basis?rotate(-layer.basis):'')+translate(-cx,-cy);
      transform(nodes[key],world[key]);
      const pin=pointing?.hand===key?reachPoint():active.get(key);
      if(pin){
        const m=poseMatrix(nodes[key]);
        const contact=jointAt(layers,key,pin.point);
        const [x,y]=xy(m,contact);
        const target=pin.target?poseMatrix(nodes[pin.target]):stageToBody;
        const [u,v]=xy(target,pin.at);
        if(Number.isFinite(u+v)){
          const weight=weightAt(pin,t)*(prior.length?blend:1);
          const inv=parent?poseMatrix(nodes[parent]).inverse():new DOMMatrix();
          const offset=local[key].offset;
          const pivot=xy(m,[cx,cy]);
          if(pin.axis){
            // In the parent's space, rotate and uniformly scale the hand
            // about its first contact until the second landmark lines up.
            const [a,b]=xy(inv,[x,y]),[c,d]=xy(inv,xy(m,pin.axis.point));
            const [e,f]=xy(inv,[u,v]),[g,h]=xy(inv,xy(target,pin.axis.at));
            const ratio=Math.hypot(g-e,h-f)/Math.hypot(c-a,d-b);
            if(Number.isFinite(ratio)&&ratio>0){
              const delta=Math.atan2(h-f,g-e)-Math.atan2(d-b,c-a);
              const angle=Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI*weight;
              const zoom=1+(ratio-1)*weight;
              const correction=new DOMMatrix().translate(a,b).rotate(angle).scale(zoom).translate(-a,-b);
              m.preMultiplySelf(inv.inverse().multiply(correction).multiply(inv));
              last[offset+2]+=angle;last[offset+3]*=zoom;
            }
          }
          const shiftX=(u-x)*weight,shiftY=(v-y)*weight;
          m.e+=shiftX;m.f+=shiftY;
          // If the next event interrupts this hold, blend from the actual
          // pinned position in parent space, not the underlying free pose.
          if(Number.isFinite(inv.a+inv.d)){
            const after=xy(m,[cx,cy]),dx=after[0]-pivot[0],dy=after[1]-pivot[1];
            last[offset]+=inv.a*dx+inv.c*dy;
            last[offset+1]+=inv.b*dx+inv.d*dy;
          }
          world[key]=matrixText(m);
          transform(nodes[key],world[key]);
        }
      }
    }
  }
  function dragSpace(key){
    const parent=layers[+key.slice(4)]?.parent;
    return (parent?nodes[parent]:key.startsWith('part')?nodes.animal:svg).getScreenCTM().inverse();
  }
  return {render,parts,svg,clear,pulse,focus,dragSpace,slot,canPoint,
    aimAt:value=>{pointing=value},pending:()=>!!(liveBody||liveFX||carry)};
}

const clone=obj=>JSON.parse(JSON.stringify(obj));
const seconds=n=>n.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' s';
const gestures={
  fox:[['wave','Acenar',2.4],['listen','Escutar',2.7],['laugh','Rir',2.2],['stamp','Selar carta',2.8],['send','Entregar carta',4],['return','Carta devolvida',4.5],['celebrate','Comemorar',2.3]],
  lume:[['schedule','Ver agenda',3],['paint','Esmaltar',3.9],['confirmed','Confirmar horário',3],['conflict','Horário ocupado',2.8],['wink','Piscar',1.6],['celebrate','Comemorar',2]],
  custom:[['bow','Inclinar',1.7],['float','Flutuar',2.6],['entry','Entrar',2.3],['celebrate','Comemorar',2.2]]
};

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

const pingoData={"version":1,"kind":"custom","name":"Pingo","role":"Guia de jardinagem · 8 camadas editáveis","layers":[{"name":"Caule","px":320,"py":255,"hidden":false},{"name":"Folha esquerda","px":317,"py":223,"hidden":false},{"name":"Folha direita","px":317,"py":201,"hidden":false},{"name":"Flor","px":320,"py":149,"hidden":false},{"name":"Vaso","px":320,"py":337,"hidden":false},{"name":"Olhos","px":320,"py":294,"hidden":false},{"name":"Gotas","px":254,"py":101,"hidden":true},{"name":"Boca","px":320,"py":310,"hidden":false}],"events":[{"name":"Regar","action":"water","shot":null},{"name":"Meta atingida","action":"bloom","shot":null},{"name":"Falta de água","action":"droop","shot":null}],"tap":0,"startIdle":false,"gaze":"part5","custom":[{"action":"water","name":"Receber água","duration":2.6,"tracks":{"part6":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":0},{"t":0.08,"x":0,"y":0,"angle":0,"scale":100,"alpha":0},{"t":0.16,"x":0,"y":7,"angle":0,"scale":100,"alpha":100},{"t":0.33,"x":0,"y":70,"angle":0,"scale":100,"alpha":100},{"t":0.4,"x":0,"y":98,"angle":0,"scale":100,"alpha":0},{"t":0.41,"x":0,"y":-10,"angle":0,"scale":100,"alpha":0},{"t":0.48,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.64,"x":0,"y":68,"angle":0,"scale":100,"alpha":100},{"t":0.71,"x":0,"y":104,"angle":0,"scale":100,"alpha":0},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":0}],"part1":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.24,"x":0,"y":0,"angle":9,"scale":100,"alpha":100},{"t":0.38,"x":0,"y":0,"angle":-16,"scale":100,"alpha":100},{"t":0.52,"x":0,"y":0,"angle":8,"scale":100,"alpha":100},{"t":0.69,"x":0,"y":0,"angle":-13,"scale":100,"alpha":100},{"t":0.83,"x":0,"y":0,"angle":5,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part2":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.31,"x":0,"y":0,"angle":-6,"scale":100,"alpha":100},{"t":0.46,"x":0,"y":0,"angle":8,"scale":100,"alpha":100},{"t":0.66,"x":0,"y":0,"angle":-9,"scale":100,"alpha":100},{"t":0.79,"x":0,"y":0,"angle":6,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part3":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.19,"x":0,"y":0,"angle":-10,"scale":100,"alpha":100},{"t":0.42,"x":0,"y":0,"angle":10,"scale":100,"alpha":100},{"t":0.68,"x":0,"y":0,"angle":-7,"scale":100,"alpha":100},{"t":0.87,"x":0,"y":0,"angle":4,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part5":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.15,"x":-4,"y":-4,"angle":0,"scale":100,"alpha":100},{"t":0.65,"x":-4,"y":-3,"angle":0,"scale":100,"alpha":100},{"t":0.78,"x":0,"y":0,"angle":0,"scale":80,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}]},"pivots":{},"look":"cursor","mood":"free"},{"action":"bloom","name":"Florescer","duration":2.1,"tracks":{"part3":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.19,"x":0,"y":14,"angle":-15,"scale":54,"alpha":100},{"t":0.49,"x":0,"y":-3,"angle":20,"scale":137,"alpha":100},{"t":0.63,"x":0,"y":0,"angle":-9,"scale":93,"alpha":100},{"t":0.77,"x":0,"y":0,"angle":5,"scale":107,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part1":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.22,"x":0,"y":0,"angle":-14,"scale":100,"alpha":100},{"t":0.49,"x":0,"y":0,"angle":24,"scale":100,"alpha":100},{"t":0.7,"x":0,"y":0,"angle":-7,"scale":100,"alpha":100},{"t":0.88,"x":0,"y":0,"angle":3,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part2":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.22,"x":0,"y":0,"angle":15,"scale":100,"alpha":100},{"t":0.49,"x":0,"y":0,"angle":-25,"scale":100,"alpha":100},{"t":0.7,"x":0,"y":0,"angle":6,"scale":100,"alpha":100},{"t":0.88,"x":0,"y":0,"angle":-4,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part5":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.2,"x":0,"y":2,"angle":0,"scale":85,"alpha":100},{"t":0.54,"x":0,"y":-4,"angle":0,"scale":104,"alpha":100},{"t":0.78,"x":0,"y":-2,"angle":0,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}]},"pivots":{},"look":"cursor","mood":"free"},{"action":"droop","name":"Murchar","duration":2.4,"tracks":{"part3":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.14,"x":0,"y":-1,"angle":-8,"scale":100,"alpha":100},{"t":0.45,"x":0,"y":18,"angle":30,"scale":72,"alpha":100},{"t":0.74,"x":0,"y":18,"angle":26,"scale":72,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part1":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.15,"x":0,"y":0,"angle":4,"scale":100,"alpha":100},{"t":0.45,"x":0,"y":0,"angle":-36,"scale":100,"alpha":100},{"t":0.76,"x":0,"y":0,"angle":-37,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part2":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.19,"x":0,"y":0,"angle":-5,"scale":100,"alpha":100},{"t":0.52,"x":0,"y":0,"angle":39,"scale":100,"alpha":100},{"t":0.75,"x":0,"y":0,"angle":39,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part5":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.46,"x":0,"y":4,"angle":0,"scale":77,"alpha":100},{"t":0.74,"x":0,"y":4,"angle":0,"scale":77,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}]},"pivots":{},"look":"cursor","mood":"free"}],"clips":[{"action":"water","name":"Receber água","duration":2.6,"tracks":{"part6":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":0},{"t":0.08,"x":0,"y":0,"angle":0,"scale":100,"alpha":0},{"t":0.16,"x":0,"y":7,"angle":0,"scale":100,"alpha":100},{"t":0.33,"x":0,"y":70,"angle":0,"scale":100,"alpha":100},{"t":0.4,"x":0,"y":98,"angle":0,"scale":100,"alpha":0},{"t":0.41,"x":0,"y":-10,"angle":0,"scale":100,"alpha":0},{"t":0.48,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.64,"x":0,"y":68,"angle":0,"scale":100,"alpha":100},{"t":0.71,"x":0,"y":104,"angle":0,"scale":100,"alpha":0},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":0}],"part1":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.24,"x":0,"y":0,"angle":9,"scale":100,"alpha":100},{"t":0.38,"x":0,"y":0,"angle":-16,"scale":100,"alpha":100},{"t":0.52,"x":0,"y":0,"angle":8,"scale":100,"alpha":100},{"t":0.69,"x":0,"y":0,"angle":-13,"scale":100,"alpha":100},{"t":0.83,"x":0,"y":0,"angle":5,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part2":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.31,"x":0,"y":0,"angle":-6,"scale":100,"alpha":100},{"t":0.46,"x":0,"y":0,"angle":8,"scale":100,"alpha":100},{"t":0.66,"x":0,"y":0,"angle":-9,"scale":100,"alpha":100},{"t":0.79,"x":0,"y":0,"angle":6,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part3":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.19,"x":0,"y":0,"angle":-10,"scale":100,"alpha":100},{"t":0.42,"x":0,"y":0,"angle":10,"scale":100,"alpha":100},{"t":0.68,"x":0,"y":0,"angle":-7,"scale":100,"alpha":100},{"t":0.87,"x":0,"y":0,"angle":4,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part5":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.15,"x":-4,"y":-4,"angle":0,"scale":100,"alpha":100},{"t":0.65,"x":-4,"y":-3,"angle":0,"scale":100,"alpha":100},{"t":0.78,"x":0,"y":0,"angle":0,"scale":80,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}]},"pivots":{},"look":"cursor","mood":"free"},{"action":"bloom","name":"Florescer","duration":2.1,"tracks":{"part3":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.19,"x":0,"y":14,"angle":-15,"scale":54,"alpha":100},{"t":0.49,"x":0,"y":-3,"angle":20,"scale":137,"alpha":100},{"t":0.63,"x":0,"y":0,"angle":-9,"scale":93,"alpha":100},{"t":0.77,"x":0,"y":0,"angle":5,"scale":107,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part1":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.22,"x":0,"y":0,"angle":-14,"scale":100,"alpha":100},{"t":0.49,"x":0,"y":0,"angle":24,"scale":100,"alpha":100},{"t":0.7,"x":0,"y":0,"angle":-7,"scale":100,"alpha":100},{"t":0.88,"x":0,"y":0,"angle":3,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part2":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.22,"x":0,"y":0,"angle":15,"scale":100,"alpha":100},{"t":0.49,"x":0,"y":0,"angle":-25,"scale":100,"alpha":100},{"t":0.7,"x":0,"y":0,"angle":6,"scale":100,"alpha":100},{"t":0.88,"x":0,"y":0,"angle":-4,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}],"part5":[{"t":0.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100},{"t":0.2,"x":0,"y":2,"angle":0,"scale":85,"alpha":100},{"t":0.54,"x":0,"y":-4,"angle":0,"scale":104,"alpha":100},{"t":0.78,"x":0,"y":-2,"angle":0,"scale":100,"alpha":100},{"t":1.0,"x":0,"y":0,"angle":0,"scale":100,"alpha":100}]},"pivots":{},"look":"cursor","mood":"free"}],"loop":false,"speed":1,"vector":"\u003csvg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"47 -5 246 246\">\n\u003cdefs>\n\u003clinearGradient id=\"leaf\" x2=\".85\" y2=\"1\">\u003cstop stop-color=\"#a8db4c\"/>\u003cstop offset=\".5\" stop-color=\"#54b94c\"/>\u003cstop offset=\"1\" stop-color=\"#076848\"/>\u003c/linearGradient>\n\u003clinearGradient id=\"pot\">\u003cstop stop-color=\"#da613e\"/>\u003cstop offset=\".24\" stop-color=\"#ffa572\"/>\u003cstop offset=\".6\" stop-color=\"#fa8354\"/>\u003cstop offset=\"1\" stop-color=\"#c14936\"/>\u003c/linearGradient>\n\u003clinearGradient id=\"lipPot\" x2=\"0\" y2=\"1\">\u003cstop stop-color=\"#ffc499\"/>\u003cstop offset=\"1\" stop-color=\"#f67a4b\"/>\u003c/linearGradient>\n\u003cg id=\"blade\">\u003cpath d=\"M0 0Q-70 15 -79 -53 Q-10 -68 0 0\" fill=\"url(#leaf)\"/>\u003cpath d=\"M0 0Q-30 -32 -62 -44\" fill=\"none\" stroke=\"#e9f699\" opacity=\".46\" stroke-width=\"3\"/>\u003c/g>\n\u003cpath id=\"drop\" d=\"M0 0Q-14 17 0 19Q14 17 0 0\" fill=\"#32a7db\"/>\n\u003cellipse id=\"petal\" cx=\"0\" cy=\"-13\" rx=\"8\" ry=\"14\" fill=\"#fff7e3\"/>\n\u003c/defs>\n\u003cg aria-label=\"Caule\">\u003cg class=\"stem\">\u003cpath d=\"M170 151 Q162 109 170 64\" fill=\"none\" stroke=\"#268748\" stroke-width=\"8\" stroke-linecap=\"round\"/>\u003c/g>\u003c/g>\n\u003cg aria-label=\"Folha esquerda\">\u003cg transform=\"translate(168 124)\">\u003cg class=\"left-leaf\">\u003cuse href=\"#blade\"/>\u003c/g>\u003c/g>\u003c/g>\n\u003cg aria-label=\"Folha direita\">\u003cg transform=\"translate(168 107) scale(-.87 .87)\">\u003cg class=\"right-leaf\">\u003cuse href=\"#blade\"/>\u003c/g>\u003c/g>\u003c/g>\n\u003cg aria-label=\"Flor\">\u003cg transform=\"translate(170 67)\">\u003cg class=\"flower\">\u003cuse href=\"#petal\"/>\u003cuse href=\"#petal\" transform=\"rotate(60)\"/>\u003cuse href=\"#petal\" transform=\"rotate(120)\"/>\u003cuse href=\"#petal\" transform=\"rotate(180)\"/>\u003cuse href=\"#petal\" transform=\"rotate(240)\"/>\u003cuse href=\"#petal\" transform=\"rotate(300)\"/>\u003ccircle r=\"11\" fill=\"#ffb524\"/>\u003ccircle r=\"4\" cx=\"-3\" cy=\"-4\" fill=\"#ffdc68\"/>\u003c/g>\u003c/g>\u003c/g>\n\u003cg aria-label=\"Vaso\">\u003cpath fill=\"url(#pot)\" d=\"M112 149 H228 L217 202Q215 215 197 215H143Q125 215 123 202Z\"/>\u003crect x=\"105\" y=\"134\" width=\"130\" height=\"25\" rx=\"9\" fill=\"url(#lipPot)\"/>\u003cpath d=\"M116 139H210\" stroke=\"#ffdfc3\" stroke-linecap=\"round\" stroke-width=\"3\"/>\u003c/g>\n\u003cg aria-label=\"Olhos\">\u003cg fill=\"#522a2c\">\u003cellipse cx=\"148\" cy=\"179\" rx=\"5\" ry=\"8\"/>\u003cellipse cx=\"192\" cy=\"179\" rx=\"5\" ry=\"8\"/>\u003c/g>\u003c/g>\n\u003cg aria-label=\"Gotas\">\u003cg class=\"water\">\u003cuse href=\"#drop\" x=\"101\" y=\"33\"/>\u003cuse href=\"#drop\" x=\"123\" y=\"15\"/>\u003cuse href=\"#drop\" x=\"141\" y=\"39\"/>\u003c/g>\u003c/g>\n\u003cg aria-label=\"Boca\">\u003cpath d=\"M161 189Q170 199 179 189\" fill=\"none\" stroke=\"#522a2c\" stroke-width=\"4\" stroke-linecap=\"round\"/>\u003c/g>\u003c/svg>","follow":"part1","mouth":"part7","ground":341,"shadow":true};
const artwork={"lume": "<svg viewBox=\"0 0 640 430\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\">\n<defs>\n  <linearGradient id=\"nailPolish\" x2=\".7\" y2=\"1\"><stop stop-color=\"#ff84ac\"/><stop offset=\"1\" stop-color=\"#d31b70\"/></linearGradient>\n  <clipPath id=\"sampleCut\"><rect x=\"-43\" y=\"-58\" width=\"86\" height=\"118\" rx=\"38\"/></clipPath>\n</defs>\n<g id=\"animal\">\n<g transform=\"translate(133 20) scale(.296)\">\n<svg width=\"1254\" height=\"1254\" class=\"ld-avatar\" viewBox=\"0 0 1254 1254\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\" focusable=\"false\">\n  <defs>\n    <image id=\"paint-bottle\" width=\"800\" height=\"1008\" href=\"data:image/webp;base64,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\" preserveAspectRatio=\"none\"/>\n<image id=\"paint-white\" width=\"193\" height=\"262\" href=\"data:image/webp;base64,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\" preserveAspectRatio=\"none\"/>\n<image id=\"paint-wink\" width=\"227\" height=\"132\" href=\"data:image/webp;base64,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\" preserveAspectRatio=\"none\"/>\n<image id=\"paint-mouth\" width=\"233\" height=\"132\" href=\"data:image/webp;base64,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\" preserveAspectRatio=\"none\"/>\n    <mask id=\"eye-mask\" maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"193\" height=\"262\" style=\"mask-type:alpha\"><use href=\"#paint-white\"/></mask>\n    <radialGradient id=\"lume-iris\" cx=\"46%\" cy=\"35%\" r=\"74%\">\n      <stop stop-color=\"#250f27\"/><stop offset=\".56\" stop-color=\"#34132e\"/>\n      <stop offset=\".86\" stop-color=\"#592040\"/><stop offset=\"1\" stop-color=\"#71314e\"/>\n    </radialGradient>\n    <radialGradient id=\"blush\"><stop stop-color=\"#cb215a\" stop-opacity=\".86\"/><stop offset=\"1\" stop-color=\"#d81e66\" stop-opacity=\"0\"/></radialGradient>\n    <linearGradient id=\"lip\" x2=\".25\" y2=\"1\" gradientUnits=\"objectBoundingBox\"><stop stop-color=\"#260822\"/><stop offset=\".64\" stop-color=\"#67143e\"/><stop offset=\"1\" stop-color=\"#96315b\"/></linearGradient>\n  </defs>\n  <g class=\"bottle\">\n    <use class=\"glass\" href=\"#paint-bottle\" x=\"220\" y=\"110\"/>\n    <g class=\"features\">\n      <g class=\"blush\" opacity=\"0\" fill=\"url(#blush)\"><ellipse cx=\"379\" cy=\"821\" rx=\"65\" ry=\"32\"/><ellipse cx=\"853\" cy=\"821\" rx=\"64\" ry=\"32\"/></g>\n      <g class=\"eye\" transform=\"translate(478 716)\">\n      <g class=\"opened\" opacity=\"1\" transform=\"scale(1 .88)\">\n        <g transform=\"translate(-96 -132)\">\n          <use href=\"#paint-white\"/>\n          <g mask=\"url(#eye-mask)\">\n            <g class=\"pupil\" transform=\"translate(96 131) scale(1 1.136)\">\n              <ellipse rx=\"50\" ry=\"62\" fill=\"url(#lume-iris)\"/>\n              <ellipse cx=\"-15\" cy=\"-22\" rx=\"10\" ry=\"9\" fill=\"#fff5f2\" opacity=\".91\"/>\n            </g>\n          </g>\n        </g>\n      </g>\n      <g class=\"closed\" opacity=\"0\"><use href=\"#paint-wink\" x=\"-116\" y=\"-75\"/></g>\n    </g><g class=\"eye\" transform=\"translate(766 716)\">\n      <g class=\"opened\" opacity=\"1\" transform=\"scale(0.97 .88)\">\n        <g transform=\"translate(-96 -132)\">\n          <use href=\"#paint-white\"/>\n          <g mask=\"url(#eye-mask)\">\n            <g class=\"pupil\" transform=\"translate(96 131) scale(1 1.136)\">\n              <ellipse rx=\"50\" ry=\"62\" fill=\"url(#lume-iris)\"/>\n              <ellipse cx=\"-15\" cy=\"-22\" rx=\"10\" ry=\"9\" fill=\"#fff5f2\" opacity=\".91\"/>\n            </g>\n          </g>\n        </g>\n      </g>\n      <g class=\"closed\" opacity=\"0\"><use href=\"#paint-wink\" x=\"-116\" y=\"-75\"/></g>\n    </g>\n      <g class=\"mouth-pose\" transform=\"translate(643 864)\">\n        <g class=\"smile\" transform=\"scale(.8 .73)\"><use href=\"#paint-mouth\" x=\"-117\" y=\"-66\"/></g>\n        <ellipse class=\"round\" cx=\"1\" cy=\"3\" rx=\"25\" ry=\"31\" fill=\"url(#lip)\" opacity=\"0\"/>\n      </g>\n    </g>\n  </g>\n</svg>\n</g>\n</g>\n<g id=\"book\" opacity=\"0\">\n <rect x=\"-68\" y=\"-80\" width=\"136\" height=\"160\" rx=\"19\" fill=\"#bb749f\"/>\n <rect x=\"-68\" y=\"-85\" width=\"136\" height=\"160\" rx=\"19\" fill=\"white\"/>\n <path d=\"M-68 -48V-67Q-68 -85 -49 -85H49Q68 -85 68 -66V-48\" fill=\"#cd4683\"/>\n <path d=\"M-36 -93V-72M36 -93V-72\" stroke=\"#4e2647\" stroke-width=\"10\" stroke-linecap=\"round\"/>\n <path d=\"M-44 -19H44M-44 10H44M-44 39H44\" stroke=\"#f3dceb\" stroke-width=\"13\" stroke-linecap=\"round\"/>\n <rect id=\"slot\" x=\"-50\" y=\"-26\" width=\"100\" height=\"14\" rx=\"7\" fill=\"#b16adc\"/>\n <path id=\"paintCheck\" d=\"M-41 12L-10 44L45 -25\" fill=\"none\" stroke=\"#da2474\" stroke-width=\"15\" stroke-linecap=\"round\" stroke-linejoin=\"round\" pathLength=\"1\"/>\n <path id=\"cross\" d=\"M-38 -18L38 48M38 -18L-38 48\" fill=\"none\" stroke=\"#e05246\" stroke-width=\"14\" stroke-linecap=\"round\" pathLength=\"1\"/>\n</g>\n<g id=\"sample\" opacity=\"0\">\n <rect x=\"-10\" y=\"5\" width=\"20\" height=\"108\" rx=\"8\" fill=\"#cf99ae\"/>\n <rect x=\"-47\" y=\"-62\" width=\"94\" height=\"126\" rx=\"40\" fill=\"#fff7e7\"/>\n <g clip-path=\"url(#sampleCut)\" stroke=\"url(#nailPolish)\" fill=\"none\" stroke-width=\"35\" stroke-linecap=\"round\">\n  <path id=\"stroke\" d=\"M-26 -59V62\" pathLength=\"1\"/><path id=\"stroke2\" d=\"M0 62V-59\" pathLength=\"1\"/><path id=\"stroke3\" d=\"M26 -59V62\" pathLength=\"1\"/>\n </g>\n <path d=\"M-31 0V-24Q-30 -41 -18 -44\" fill=\"none\" stroke=\"white\" opacity=\".6\" stroke-width=\"6\" stroke-linecap=\"round\"/>\n</g>\n<g id=\"brush\" opacity=\"0\"><rect x=\"-5\" y=\"-64\" width=\"10\" height=\"55\" rx=\"3\" fill=\"#673453\"/><rect x=\"-18\" y=\"-114\" width=\"36\" height=\"61\" rx=\"9\" fill=\"#452141\"/><path d=\"M-6 -23H6L17 0Q0 8 -17 0Z\" fill=\"#db2367\"/></g>\n</svg>\n", "fox": "<svg viewBox=\"0 0 640 430\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\">\n<defs>\n <linearGradient id=\"fur\" x1=\"0\" y1=\"0\" x2=\".23\" y2=\"1\"><stop stop-color=\"#ffb843\"/><stop offset=\".56\" stop-color=\"#fb792b\"/><stop offset=\"1\" stop-color=\"#e85227\"/></linearGradient>\n <linearGradient id=\"blue\" x2=\".3\" y2=\"1\"><stop stop-color=\"#679cfe\"/><stop offset=\".58\" stop-color=\"#4770d4\"/><stop offset=\"1\" stop-color=\"#314992\"/></linearGradient>\n <linearGradient id=\"fluff\" x2=\".15\" y2=\"1\"><stop stop-color=\"#fff9eb\"/><stop offset=\"1\" stop-color=\"#ffe3bd\"/></linearGradient>\n <linearGradient id=\"tailpaint\" x2=\".9\" y2=\".2\"><stop stop-color=\"#ffac39\"/><stop offset=\"1\" stop-color=\"#ef5321\"/></linearGradient>\n <g id=\"paw\"><path fill=\"#532b39\" d=\"M-13 -5Q-22 6 -15 17Q-11 24 0 24Q14 25 18 15Q23 5 13 -6Z\"/><path d=\"M-8 21l-1 -6M3 23v-6\" stroke=\"#2e2237\" stroke-width=\"2.5\" stroke-linecap=\"round\"/></g>\n <g id=\"boot\"><path d=\"M-12 -24H12L14 0Q29 2 28 13Q28 19 21 19H-11Q-17 19 -16 11Z\" fill=\"#472837\"/><path d=\"M7 6Q13 1 19 6\" fill=\"none\" stroke=\"#754451\" stroke-width=\"3.4\" stroke-linecap=\"round\"/></g>\n <g id=\"foxEar\"><path d=\"M-34 1Q-52 -44 -41 -81Q-37 -91 -24 -84Q5 -70 33 -23Z\" fill=\"#ea592a\"/><path d=\"M-43 -53Q-45 -73 -40 -83Q-37 -92 -23 -84L-4 -70Q-26 -70 -43 -53\" fill=\"#502733\"/><path d=\"M-24 -6Q-37 -41 -30 -64Q-13 -58 12 -19\" fill=\"#963b37\"/><path d=\"M-23 -8L-25 -41L-14 -32L-15 -44L3 -21\" fill=\"#ffbea0\"/></g>\n <g id=\"letter\"><rect x=\"-39\" y=\"-26\" width=\"78\" height=\"52\" rx=\"6\" fill=\"#fffdf3\" stroke=\"#e1c3a0\" stroke-width=\"2\"/><path d=\"M-37 21L-5 -2Q0 -5 6 -2L37 21\" fill=\"none\" stroke=\"#f3d5b4\" stroke-width=\"2\"/><path d=\"M-38 -22L-5 3Q0 7 5 3L38 -22\" stroke=\"#e7bc91\" fill=\"#fff6dd\" stroke-width=\"2\"/><g id=\"seal\"><circle cy=\"3\" r=\"9\" fill=\"#ef4c44\"/><path d=\"M-4 1Q-3 -2 0 1Q4 -2 4 2Q4 4 0 7Q-5 3 -4 1\" fill=\"#ffded1\"/></g></g>\n</defs>\n<g id=\"mailbox\" opacity=\"0\">\n <path d=\"M507 254V364\" stroke=\"#945836\" stroke-width=\"12\"/><rect x=\"480\" y=\"357\" width=\"54\" height=\"12\" rx=\"6\" fill=\"#874935\"/>\n <path d=\"M453 264V209Q454 175 486 174H541Q566 176 567 203V264Z\" fill=\"url(#blue)\"/>\n <path d=\"M453 264V205C453 164 506 165 506 207V264\" fill=\"#23366e\"/><path d=\"M463 210H495\" stroke=\"#121e49\" stroke-width=\"11\" stroke-linecap=\"round\"/>\n <g id=\"flag\"><path d=\"M527 223V152H556V173H527\" stroke=\"#cf4438\" stroke-width=\"6\" fill=\"#ff654f\" stroke-linejoin=\"round\"/><circle cx=\"527\" cy=\"223\" r=\"9\" fill=\"#ffcb52\"/></g>\n</g>\n<g id=\"animal\">\n <g id=\"tail\">\n <path d=\"M295 314C256 223 199 317 139 196C116 282 142 354 216 358Q264 362 295 335Z\" fill=\"url(#tailpaint)\"/>\n <path d=\"M139 196Q156 233 187 248L171 249L191 278L163 273L173 303L142 286Q125 251 139 196\" fill=\"url(#fluff)\"/>\n <path d=\"M147 302Q169 352 239 348\" stroke=\"#de4c20\" stroke-width=\"5\" fill=\"none\" stroke-linecap=\"round\" opacity=\".55\"/>\n </g>\n <g id=\"legL\"><path d=\"M291 302L288 347\" stroke=\"#d95d2b\" stroke-linecap=\"round\" stroke-width=\"32\"/><use href=\"#boot\" transform=\"translate(287 349) scale(-1 1)\"/></g>\n <g id=\"legR\"><path d=\"M347 302L351 347\" stroke=\"#d95d2b\" stroke-linecap=\"round\" stroke-width=\"32\"/><use href=\"#boot\" transform=\"translate(351 349)\"/></g>\n <g id=\"torso\">\n <g id=\"armFar\"><path d=\"M354 249Q388 248 393 299\" fill=\"none\" stroke=\"#ef6927\" stroke-width=\"31\" stroke-linecap=\"round\"/><use href=\"#paw\" transform=\"translate(393 292)\"/></g>\n <path fill=\"url(#fur)\" d=\"M281 211Q252 259 256 296C257 354 385 352 383 293Q384 243 352 206Z\"/>\n <path fill=\"url(#fluff)\" d=\"M303 222Q281 260 286 293C289 330 358 330 360 298Q363 258 343 225\"/>\n <path d=\"M365 229Q332 268 268 281\" stroke=\"#253565\" stroke-width=\"15\" fill=\"none\"/>\n <path d=\"M367 225Q332 264 268 277\" stroke=\"#4b6fc0\" stroke-width=\"10\" fill=\"none\"/>\n <g id=\"bag\"><rect x=\"233\" y=\"269\" width=\"83\" height=\"65\" rx=\"16\" fill=\"#293771\"/><rect x=\"237\" y=\"265\" width=\"80\" height=\"63\" rx=\"14\" fill=\"url(#blue)\"/><path d=\"M237 277Q237 264 251 264H304Q317 264 317 277V290Q279 306 237 289Z\" fill=\"#739df8\"/><rect x=\"270\" y=\"287\" width=\"15\" height=\"17\" rx=\"4\" fill=\"#ffcc58\"/><circle cx=\"277\" cy=\"295\" r=\"3\" fill=\"#e08028\"/></g>\n <g id=\"armNear\"><path d=\"M278 249Q262 252 244 278\" stroke=\"#f5832d\" fill=\"none\" stroke-width=\"29\" stroke-linecap=\"round\"/><use href=\"#paw\" transform=\"translate(247 271) rotate(25)\"/></g>\n <g id=\"head\">\n  <g transform=\"translate(248 150)\"><g id=\"earL\"><use href=\"#foxEar\"/></g></g>\n  <g transform=\"translate(392 150)\"><g id=\"earR\"><use href=\"#foxEar\" transform=\"scale(-1 1)\"/></g></g>\n  <path d=\"M208 166Q224 99 315 106Q410 99 429 167L453 189L435 191L446 204Q416 244 322 243Q230 244 193 205L205 194L188 191Z\" fill=\"url(#fur)\"/>\n  <path d=\"M196 205Q239 154 290 197Q320 222 349 197Q403 154 443 205Q411 247 322 247Q230 247 196 205\" fill=\"url(#fluff)\"/>\n  <g id=\"face\">\n   <g id=\"eyeL\" transform=\"translate(273 178)\"><ellipse rx=\"17\" ry=\"22\" fill=\"#fffdf8\"/><g class=\"iris\"><ellipse rx=\"12.5\" ry=\"18\" fill=\"#302132\"/><circle cx=\"-4\" cy=\"-7\" r=\"4.8\" fill=\"white\"/><circle cx=\"4\" cy=\"5\" r=\"2\" fill=\"#ad8495\"/></g></g>\n   <g id=\"eyeR\" transform=\"translate(367 178)\"><ellipse rx=\"17\" ry=\"22\" fill=\"#fffdf8\"/><g class=\"iris\"><ellipse rx=\"12.5\" ry=\"18\" fill=\"#302132\"/><circle cx=\"-4\" cy=\"-7\" r=\"4.8\" fill=\"white\"/><circle cx=\"4\" cy=\"5\" r=\"2\" fill=\"#ad8495\"/></g></g>\n   <g stroke=\"#3d2334\" stroke-width=\"6\" stroke-linecap=\"round\" fill=\"none\"><path id=\"happyL\" opacity=\"0\" d=\"M259 179Q273 162 287 179\"/><path id=\"happyR\" opacity=\"0\" d=\"M353 179Q367 162 381 179\"/><path id=\"browL\" d=\"M259 150Q271 141 280 144\"/><path id=\"browR\" d=\"M360 144Q372 141 381 150\"/></g>\n   <g fill=\"#ff9079\" opacity=\".8\"><ellipse cx=\"250\" cy=\"198\" rx=\"13\" ry=\"6.5\"/><ellipse cx=\"390\" cy=\"198\" rx=\"13\" ry=\"6.5\"/></g>\n   <path fill=\"#322235\" d=\"M305 191C306 184 334 184 335 191Q335 199 320 205Q305 199 305 191\"/><ellipse cx=\"315\" cy=\"190\" rx=\"5\" ry=\"2\" fill=\"#876164\"/>\n   <g id=\"smile\"><path d=\"M301 210Q310 221 320 210Q330 221 339 210\" fill=\"none\" stroke=\"#4c2832\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g>\n   <g id=\"laugh\" opacity=\"0\"><path d=\"M302 210Q320 216 338 210C335 235 305 235 302 210\" fill=\"#4c2030\"/><path d=\"M309 222Q320 215 331 222Q320 234 309 222\" fill=\"#fd7991\"/></g>\n   <ellipse id=\"oh\" opacity=\"0\" cx=\"320\" cy=\"218\" rx=\"7\" ry=\"9\" fill=\"#542135\"/>\n  </g>\n  <g id=\"cap\"><path d=\"M243 122C227 85 249 72 276 73C302 53 350 64 365 80Q396 82 398 103Q396 119 390 126Z\" fill=\"url(#blue)\"/>\n   <path d=\"M245 117Q309 94 390 115L390 132Q308 122 243 137Z\" fill=\"#2d356c\"/>\n   <path d=\"M246 132Q309 117 390 126Q437 141 392 145Q326 133 251 139Z\" fill=\"#253360\"/>\n   <path d=\"M245 130Q319 113 389 124Q421 133 407 138Q324 124 248 137\" fill=\"#517bde\"/>\n   <rect x=\"300\" y=\"86\" width=\"42\" height=\"27\" rx=\"6\" fill=\"#ffdc7a\" transform=\"rotate(-3 321 99)\"/><path d=\"M304 91L321 101L338 90\" stroke=\"#c97f32\" stroke-width=\"3\" fill=\"none\"/>\n  </g>\n </g>\n </g>\n</g>\n<g id=\"mail\" opacity=\"0\"><use href=\"#letter\"/></g>\n<g id=\"note\" opacity=\"0\"><path d=\"M-9 -10Q-4 -20 -13 -28C-28 -59 28 -59 13 -28Q4 -20 9 -10\" fill=\"#b44636\"/>\n <ellipse cy=\"-35\" rx=\"15\" ry=\"12\" fill=\"#e26042\"/><ellipse cx=\"-4\" cy=\"-39\" rx=\"6\" ry=\"3\" fill=\"#ffb77a\"/>\n <rect x=\"-25\" y=\"-14\" width=\"50\" height=\"11\" rx=\"4\" fill=\"#ffad42\"/>\n <rect x=\"-23\" y=\"-5\" width=\"46\" height=\"6\" rx=\"3\" fill=\"#602738\"/></g>\n</svg>\n"};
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

// Use a separate shadow root for each instance to keep local SVG references isolated.
const mounted=new WeakMap();
const templates={
  lume:()=>newProject('lume','Lume','Assistente do salão'),
  pipa:()=>newProject('fox','Pipa','Raposinha dos correios'),
  pingo:()=>clone(pingoData)
};
// The catalog lists only the three bundled projects. Imported projects are independent.
function galeria(){
  const colors={lume:'#cd658b',pipa:'#f37a38',pingo:'#4aa75b'};
  return Object.keys(templates).map(id=>{
    const p=templates[id]();
    return [id,p.name,['Original'],[colors[id]],p.role.split(' · ')[0]];
  });
}
function criar(nome){
  if(!Object.hasOwn(templates,nome))throw Error('Escolha lume, pipa ou pingo.');
  const project=templates[nome]();
  project.startIdle=true;
  project.tap=project.kind==='custom'?0:1;
  return project;
}
function montar(host,input='lume'){
  if(!(host instanceof HTMLElement))throw Error('Informe o elemento que receberá o mascote.');
  const project=typeof input==='string'?criar(input):clone(input);
  validateProject(project);
  const old=mounted.get(host);
  if(old)old.destruir();
  const shell=host.shadowRoot||host.attachShadow({mode:'open'});
  const stage=document.createElement('button');
  stage.type='button';
  stage.setAttribute('aria-label',project.name);
  stage.style.cssText='display:block;width:100%;height:100%;aspect-ratio:640/430;background:none;border:none;padding:0;cursor:pointer;touch-action:manipulation';
  shell.append(stage);
  const api=runPlayer(project,artwork[project.kind]||'',stage);
  const svg=stage.querySelector('svg');
  svg.style.cssText='display:block;width:100%;height:100%';
  const output=Object.freeze({...api,destruir(){
    if(mounted.get(host)===output){api.destruir();mounted.delete(host)}
  }});
  mounted.set(host,output);
  return output;
}
window.MotorMascotes=Object.freeze({
  criar,montar,galeria,sugerir:suggest,compor:compose,trilha:movementTrack,
  movimentos:()=>Object.keys(recipes),
  validar(p){validateProject(clone(p));return true}
});

})();