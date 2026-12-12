// The flat SVG paint order never changes. Parent transforms are composed in stage
// space, so a wing can stay behind the body while following its movement.
const capacity={layers:128,events:256};
const springDefault={strength:55,frequency:3.5,damping:.54};
const springRange={strength:[0,100],frequency:[1,10],damping:[.2,1]};
const bounded=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
function rigOrder(layers){
  const result=[],seen=new Set(),pending=new Set();
  function walk(i){
    if(seen.has(i))return;
    if(pending.has(i))throw Error('Uma camada não pode ser ancestral de si mesma.');
    pending.add(i);
    const {parent,spring}=layers[i];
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
