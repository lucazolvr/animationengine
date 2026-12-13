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
