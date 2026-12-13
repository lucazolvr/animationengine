// Sample exported stage coordinates, not the interpolated input controls.
// Each contact records the first failure and its worst frame for targeted review.
function auditContacts(project,fps=60){
  const report={fps,amostras:0,falhas:0,cenas:[]};
  const layers=project.layers,links=layers.flatMap((l,i)=>l.span?[i]:[]);
  if(!links.length&&!project.hands?.length&&!project.clips.some(c=>c.pins?.length||c.checks?.length))return report;
  const actor=engine(document.createElement('div'),project,artFor(project),true);
  const animal=actor.svg.querySelector('#animal');
  const nodes=Object.fromEntries(layers.map((l,i)=>['part'+i,actor.svg.querySelector('#part'+i)]));
  for(const clip of project.clips){
    const steps=Math.ceil(fps*clip.duration/project.speed);
    const contacts=[...(clip.pins||[]),...(clip.checks||[])];
    const times=new Set(Array.from({length:steps+1},(_,i)=>i/steps));
    for(const c of contacts){times.add(c.start??0);times.add(c.end??1)}
    const results=new Map(),row={cena:clip.name,medidas:[]};
    const hands=project.hands||[];
    if(hands.length){
      row.maos=hands.map(h=>({punho:layers[jointIndex(layers,h.wrist)].name,dedos:h.count,amostras:0,falhas:0}));
      // Inspect subframe switches and intervening overlaps, including short holds.
      const keys=new Set(hands.flatMap(h=>[h.wrist,...h.digits.flat()]));
      const edges=new Set([0,1]);
      for(const key of keys)for(const p of clip.tracks?.[key]||[])edges.add(p.t);
      let prev=0;
      for(const t of [...edges].sort((a,b)=>a-b)){
        times.add(t);times.add((prev+t)/2);prev=t;
      }
    }
    row.instantes=times.size;
    report.cenas.push(row);
    function test(key,label,value,limit,t,visible=true){
      if(!results.has(key))results.set(key,{nome:label,amostras:0,falhas:0,maximoPx:0});
      const r=results.get(key);
      r.amostras++;report.amostras++;
      const finite=Number.isFinite(value);
      if(!visible||!finite||value>limit){
        if(!r.falhas)r.primeiraFalha={t,quadro:Math.round(t*steps),motivo:!visible?'peça oculta':!finite?'matriz inválida':'distância'};
        r.falhas++;report.falhas++;
      }
      if(finite&&value>r.maximoPx){r.maximoPx=value;r.piorT=t}
    }
    for(const t of [...times].sort((a,b)=>a-b)){
      actor.render(clip,t,0,true);
      const stage=poseMatrix(animal.parentNode).multiply(poseMatrix(animal));
      const cache=new Map();
      function pos(key,point){
        if(!key)return point;
        if(!cache.has(key))cache.set(key,stage.multiply(poseMatrix(nodes[key])));
        return xy(cache.get(key),jointAt(layers,key,point));
      }
      const visible=key=>!key||Number(nodes[key].getAttribute('opacity'))>.01;
      hands.forEach((hand,i)=>{
        if(!visible(hand.wrist))return;
        const result=row.maos[i];
        hand.digits.forEach((choices,digit)=>{
          const active=choices.filter(visible);
          result.amostras++;report.amostras++;
          if(active.length!==1){
            if(!result.falhas)result.primeiraFalha={t,quadro:Math.round(t*steps),dedo:digit+1,
              motivo:active.length?'desenhos simultâneos':'dedo sem camada ativa',camadas:active};
            result.falhas++;report.falhas++;
          }
        });
      });
      for(const i of links){
        const part='part'+i,{name,span,parent,px,py}=layers[i];
        if(!visible(part)&&!visible(span.to))continue;
        const a=pos(part),b=pos(part,span.end);
        const base=parent?pos(parent,[px,py]):xy(stage,[px,py]);
        const tip=pos(span.to,span.point);
        test(part,name,Math.max(separation(a,base),separation(b,tip)),.25,t,visible(part)&&visible(span.to));
        if(span.range){
          const len=separation(a,b),[min,max]=span.range;
          test(part+'-range',name+' · excesso de alcance',Math.max(0,min-len,len-max),.01,t);
        }
      }
      contacts.forEach((c,i)=>{
        if(t<(c.start??0)||t>(c.end??1))return;
        const label=layers[jointIndex(layers,c.part)].name+' → '+(c.target?layers[jointIndex(layers,c.target)].name:'palco');
        test('c'+i,label,separation(pos(c.part,c.point),pos(c.target,c.at)),c.tolerance??.5,t,visible(c.part)&&visible(c.target));
        if(c.axis)test('axis'+i,label+' · segundo ponto',separation(pos(c.part,c.axis.point),pos(c.target,c.axis.at)),
          c.tolerance??.5,t,visible(c.part)&&visible(c.target));
      });
    }
    row.medidas=[...results.values()].map(m=>({...m,maximoPx:+m.maximoPx.toFixed(5)}));
  }
  return report;
}

// Look at the rendered alpha channel as well. A pivot can match perfectly
// even when an illustration has transparent padding around a joint.
function countIslands(pixels,w,h,queue){
  let count=0;
  for(let i=0;i<w*h;i++){
    if(pixels[4*i+3]<64)continue;
    let n=1;queue[0]=i;pixels[4*i+3]=0;
    for(let head=0;head<n;head++){
      const p=queue[head],x=p%w;
      for(let row=p-w;row<=p+w;row+=w){
        if(row<0||row>=w*h)continue;
        for(let q=row-(x>0);q<=row+(x<w-1);q++){
          if(pixels[q*4+3]>=64){
            pixels[q*4+3]=0;queue[n++]=q;
          }
        }
      }
    }
    if(n>=16)count++;
  }
  return count;
}
// Free the decoded source after sampling. A unique data URL per pose keeps
// thousands of SVG documents alive in the image cache during long reviews.
async function rasterAlpha(svg,ctx,xml){
  const {width:w,height:h}=ctx.canvas;
  const image=new Image();
  const url=URL.createObjectURL(new Blob([xml.serializeToString(svg)],{type:'image/svg+xml'}));
  try{
    image.src=url;
    await image.decode();
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(image,0,0);
    return ctx.getImageData(0,0,w,h).data;
  }finally{
    URL.revokeObjectURL(url);
    image.removeAttribute('src');
  }
}
async function reviewContacts(project,fps){
  const report=auditContacts(project,fps);
  if(project.clips.some(c=>[...(c.pins||[]),...(c.checks||[])].some(p=>p.grip)))
    await reviewGrips(project,fps,report);
  if(!project.connected)return report;
  const rig=engine(document.createElement('div'),project,artFor(project),true);
  const svg=rig.svg,animal=svg.querySelector('#animal');
  // Exclude scenery and props. The logical transforms are still solved.
  for(const node of [...animal.children])if(!project.connected.includes(node.id))node.remove();
  for(const node of [...svg.children])if(node!==animal.parentNode&&node.localName!=='defs')node.remove();
  const canvas=document.createElement('canvas'),w=640,h=430;
  canvas.width=w;canvas.height=h;
  svg.setAttribute('width',w);svg.setAttribute('height',h);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const queue=new Int32Array(w*h),xml=new XMLSerializer();
  report.silhueta=[];
  for(const shot of project.clips){
    const steps=Math.ceil(shot.duration*fps/project.speed);
    const row={cena:shot.name,quadros:steps+1,falhas:0};
    for(let frame=0;frame<=steps;frame++){
      rig.render(shot,frame/steps,0,true);
      const groups=countIslands(await rasterAlpha(svg,ctx,xml),w,h,queue);
      report.amostras++;
      if(groups!==1){
        if(!row.falhas)row.primeiraFalha={quadro:frame,t:frame/steps,grupos:groups};
        row.falhas++;report.falhas++;
      }
    }
    report.silhueta.push(row);
  }
  return report;
}

// Rasterize just the two opposing digits and the object, independently.
// Checking the two intersections avoids a false pass from unrelated artwork
// such as a palm touching a handle while the thumb is in the air.
async function reviewGrips(project,fps,report){
  const actor=engine(document.createElement('div'),project,artFor(project),true);
  const svg=actor.svg,animal=svg.querySelector('#animal');
  const nodes=new Map([...animal.children].map(n=>[n.id,n]));
  const w=640,h=430,canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const xml=new XMLSerializer();
  const isolated=svg.cloneNode(false);
  isolated.setAttribute('width',w);isolated.setAttribute('height',h);
  for(const item of [...svg.children])if(item.localName==='defs')isolated.append(item);
  const holder=animal.parentNode.cloneNode(false),group=animal.cloneNode(false);
  isolated.append(holder);holder.append(group);
  async function alpha(key){
    group.replaceChildren(nodes.get(key).cloneNode(true));
    return rasterAlpha(isolated,ctx,xml);
  }
  function overlap(a,b){
    let count=0;
    for(let i=3;i<a.length;i+=4)if(a[i]>=128&&b[i]>=128)count++;
    return count;
  }
  report.pegadas=[];
  for(const clip of project.clips){
    const steps=Math.ceil(fps*clip.duration/project.speed);
    for(const pin of [...(clip.pins||[]),...(clip.checks||[])]){
      if(!pin.grip)continue;
      const {front,back,minPixels=4}=pin.grip,{start=0,end=1}=pin;
      const name=k=>project.layers[jointIndex(project.layers,k)].name;
      const row={cena:clip.name,punho:name(pin.part),objeto:name(pin.target),amostras:0,
        limiarPx:minPixels,minFrentePx:Infinity,minTrasPx:Infinity,falhas:0};
      report.pegadas.push(row);
      const times=new Set([start,end]);
      for(let n=Math.ceil(start*steps);n<=end*steps;n++)times.add(n/steps);
      for(const t of [...times].sort((a,b)=>a-b)){
        actor.render(clip,t,0,true);
        holder.setAttribute('transform',matrixText(poseMatrix(animal.parentNode)));
        group.setAttribute('transform',matrixText(poseMatrix(animal)));
        const obj=await alpha(pin.target);
        const frente=overlap(obj,await alpha(front)),tras=overlap(obj,await alpha(back));
        row.minFrentePx=Math.min(row.minFrentePx,frente);
        row.minTrasPx=Math.min(row.minTrasPx,tras);
        row.amostras++;report.amostras++;
        if(Math.min(frente,tras)<minPixels){
          if(!row.falhas)row.primeiraFalha={t,quadro:Math.round(t*steps),frente,tras};
          report.falhas++;row.falhas++;
        }
      }
    }
  }
}
