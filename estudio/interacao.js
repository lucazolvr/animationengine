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
