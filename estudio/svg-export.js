// Sample the same rig as the HTML player. Keep only the keys needed to reconstruct the motion.
// CSS interpolates between them at display refresh rate; artwork is stored once.
async function exportSVG({compact=true,size=[640,430],view=[0,0,640,430]}={}){
  const seconds=duration()/project.speed;
  if(seconds>180)throw Error('Divida a sequência em trechos de até 3 minutos para exportar em SVG.');
  const box=make('div'),e=engine(box,project,artFor(project),true);
  const contacts=project.hands?.length||project.layers.some(l=>l.span)||project.clips.some(c=>c.pins?.length);
  const count=Math.ceil(seconds*(contacts?60:30));
  // Keep a common clock for every constrained chain. Independently thinning
  // a parent's and a child's matrices can separate the same pair of anchors.
  const linked=new Set();
  function include(key){
    if(!key||linked.has(key))return;
    linked.add(key);
    include(project.layers[+key.slice(4)].parent);
  }
  project.layers.forEach((layer,i)=>{
    if(layer.span){include('part'+i);include(layer.span.to)}
  });
  for(const hand of project.hands||[])hand.digits.flat().forEach(include);
  for(const shot of project.clips)for(const pin of [...(shot.pins||[]),...(shot.checks||[])]){
    include(pin.part);include(pin.target);
  }
  const samples=Array.from({length:count+1},(_,i)=>i);
  const dt=seconds/count;
  const svg=e.svg;
  svg.setAttribute('width',size[0]);svg.setAttribute('height',size[1]);
  svg.setAttribute('viewBox',view.join(' '));
  svg.removeAttribute('aria-hidden');
  const channels=[];
  const transformValue=el=>{
    const list=el.transform?.baseVal;
    if(!list||!list.numberOfItems)return [1,0,0,1,0,0];
    let m=list.getItem(0).matrix;
    for(let j=1;j<list.numberOfItems;j++)m=m.multiply(list.getItem(j).matrix);
    return [m.a,m.b,m.c,m.d,m.e,m.f];
  };
  const first=shotAt(0);
  e.render(first.shot,0,0,true);
  const stored=svg.cloneNode(true);
  const nodes=[...svg.querySelectorAll('*')];
  const copy=[...stored.querySelectorAll('*')];
  const visible=new Set();
  for(let i=0;i<nodes.length;i++){
    const node=nodes[i];
    if(node.getAttribute('opacity')!=='0')visible.add(i);
    if(!node.transform)continue;
    // Imported artwork is static below its part wrapper. Sampling every
    // gradient, path and highlight would multiply memory by the frame count.
    if(project.kind==='custom'&&node.parentNode.closest('#animal')&&node.parentNode.id!=='animal')continue;
    for(const prop of ['transform','opacity','stroke-dashoffset','d']){
      if(prop==='d'&&(node.localName!=='path'||node.parentNode.id!=='armFar'))continue;
      if(prop==='stroke-dashoffset'&&!['stroke','stroke2','stroke3','paintCheck','cross'].includes(node.id))continue;
      channels.push({i,node,prop,buffer:[],last:undefined,changed:false});
    }
  }
  for(let i=0;i<=count;i++){
    const {shot,t}=shotAt(duration()*i/count);
    e.render(shot,t,i===0?0:dt,contacts);
    for(const c of channels){
      const str=c.node.getAttribute(c.prop);
      if(str===c.last){c.buffer.push(c.buffer.at(-1));continue}
      if(i>0)c.changed=true;
      c.last=str;
      let v;
      if(c.prop==='transform')v=transformValue(c.node);
      else if(c.prop==='d')v=str.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi).map(Number);
      else v=[Number(str??(c.prop==='opacity'?1:0))];
      if(c.prop==='opacity'&&v[0])visible.add(c.i);
      c.buffer.push(v);
    }
    if(i%120===119)await new Promise(resolve=>setTimeout(resolve,0));
  }
  function keys(frames,property){
    const keep=new Set([0,count]);
    const tasks=[[0,count]];
    while(tasks.length){
      const [a,b]=tasks.pop();
      const A=frames[a], B=frames[b];
      let largest=1,index=-1;
      for(let k=a+1;k<b;k++){
        const u=(k-a)/(b-a), v=frames[k];
        for(let j=0;j<v.length;j++){
          const tolerance=property==='transform'?(j<4?.0015:.26):property==='d'?.25:.006;
          const error=Math.abs(v[j]-(A[j]+(B[j]-A[j])*u))/tolerance;
          if(error>largest){largest=error;index=k}
        }
      }
      if(index>0){keep.add(index);tasks.push([a,index],[index,b])}
    }
    return [...keep].sort((a,b)=>a-b);
  }
  const style=document.createElementNS('http://www.w3.org/2000/svg','style');
  const animations=new Map();
  let rules='',idx=0;
  for(const c of channels){
    if(!c.changed||!visible.has(c.i))continue;
    const name='m'+idx++;
    const declarations=animations.get(c.i)||[];
    declarations.push(name+' '+number(seconds)+'s linear '+(project.loop?'infinite':'1')+' both');
    animations.set(c.i,declarations);
    rules+='@keyframes '+name+'{';
    const exact=contacts&&c.prop==='transform'&&(linked.has(c.node.id)||
      c.node.id==='animal'||c.node.getAttribute('data-channel')==='body');
    // Only collapse the interior of an exactly constant run. Both ends
    // remain on the common sampling clock, including visibility changes.
    const equal=(a,b)=>a===b||a.every((value,j)=>value===b[j]);
    for(const i of exact?samples:keys(c.buffer,c.prop)){
      if(exact&&compact&&i>0&&i<count&&equal(c.buffer[i],c.buffer[i-1])&&equal(c.buffer[i],c.buffer[i+1]))continue;
      const v=c.buffer[i].map(n=>+n.toFixed(exact?7:5));
      const value=c.prop==='transform'?'matrix('+v.join(',')+')':c.prop==='d'?'path("M'+v[0]+' '+v[1]+' Q'+v.slice(2).join(' ')+'")':v[0];
      rules+=(exact?+(i*100/count).toFixed(6):number(i*100/count))+'%{'+c.prop+':'+value+'}';
    }
    rules+='}';
  }
  for(const [i,values] of animations){
    const anchor='motion'+i;
    copy[i].setAttribute('data-run',anchor);
    rules+='[data-run="'+anchor+'"]{animation:'+values.join(',')+'}';
  }
  for(const [i,node] of copy.entries()){
    if(!visible.has(i)&&node.getAttribute('opacity')==='0')node.remove();
  }
  style.textContent='@media (prefers-reduced-motion: no-preference){'+rules+'}';
  stored.prepend(style);
  const title=document.createElementNS('http://www.w3.org/2000/svg','title');
  title.textContent=project.name;stored.prepend(title);
  return new XMLSerializer().serializeToString(stored);
}
