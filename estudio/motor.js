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
