// Sample exported stage coordinates, not the interpolated input controls.
// Each contact records the first failure and its worst frame for targeted review.
function auditContacts(project,fps=60){
  const report={fps,amostras:0,falhas:0,cenas:[]};
  const layers=project.layers,links=layers.flatMap((l,i)=>l.span?[i]:[]);
  if(!links.length&&!project.clips.some(c=>c.pins?.length||c.checks?.length))return report;
  const actor=engine(document.createElement('div'),project,artFor(project),true);
  const animal=actor.svg.querySelector('#animal');
  const nodes=Object.fromEntries(layers.map((l,i)=>['part'+i,actor.svg.querySelector('#part'+i)]));
  for(const clip of project.clips){
    const steps=Math.ceil(fps*clip.duration/project.speed);
    const contacts=[...(clip.pins||[]),...(clip.checks||[])];
    const times=new Set(Array.from({length:steps+1},(_,i)=>i/steps));
    for(const c of contacts){times.add(c.start??0);times.add(c.end??1)}
    const results=new Map();
    const row={cena:clip.name,instantes:times.size,medidas:[]};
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
async function reviewContacts(project,fps){
  const report=auditContacts(project,fps);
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
      const img=new Image();
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml.serializeToString(svg));
      await img.decode();
      ctx.clearRect(0,0,w,h);ctx.drawImage(img,0,0);
      const groups=countIslands(ctx.getImageData(0,0,w,h).data,w,h,queue);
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
