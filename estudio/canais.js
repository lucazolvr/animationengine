// All channels sample a common scene time. A live impulse has a separate clock.
// No cue relies on a timeout. Seeking reconstructs a pose directly.
const motionDefaults={body:'auto',fx:'auto',height:36,air:22,at:0,amount:100};
const bodyNames={auto:'Automático',jump:'Salto',nod:'Concordar',recoil:'Recuar',float:'Suspenso',off:'Sem impulso'};
const fxNames={auto:'Automático',shine:'Brilhos',confetti:'Confetes',hearts:'Corações',off:'Nenhum'};
const moods={free:'Livre',happy:'Feliz',curious:'Curioso',doubt:'Desconfiado',sad:'Triste',sleep:'Com sono',surprise:'Surpresa',thinking:'Pensativo'};
const looks={cursor:'Cursor',left:'Esquerda',front:'Frente',right:'Direita',up:'Acima',down:'Abaixo'};
const ranges={height:[6,48],air:[12,40],at:[0,78],amount:[10,100]};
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
  const fxT=clamp(time/Math.max(.001,Math.min(1.04,plan.duration-plan.at)));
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
function effects(svg,element,count=18){
  const group=element('g',svg,{'data-channel':'effects'});
  const colors=['#ee5479','#8457ee','#ffa824','#10ae9e','#ec66ac','#5298e5'];
  const sets={};
  for(const key of ['confetti','shine','hearts']){
    const root=element('g',group,{'data-effect':key,opacity:0});
    const items=Array.from({length:key==='confetti'?count:9},(_,i)=>{
      const attrs=key==='confetti'?{x:-3,y:-6,width:6,height:12,rx:2,fill:colors[i%6]}:
        key==='shine'?{d:'M0 -14 Q1 -2 11 0 Q1 2 0 14 Q-1 2 -11 0 Q-1 -2 0 -14Z',fill:['#ffb626','#fff','#ff78ac'][i%3]}:
        {d:'M0 9 C-25 -7 -6 -17 0 -7 C6 -17 25 -7 0 9Z',fill:i%2?'#ee508b':'#fc8db2'};
      return element(key==='confetti'?'rect':'path',root,attrs);
    });
    sets[key]={root,items};
  }
  let active;
  return function draw(plan,t,amount=1){
    const next=t>0&&t<1&&amount>0?sets[plan.fx]:null;
    if(active!==next){if(active)fade(active.root,0);active=next}
    if(!active)return;
    fade(active.root,amount);
    const {cx,cy}=plan;
    active.items.forEach((node,i)=>{
      const u=clamp((t-(i%4)*.047)/.84);
      const phi=(i*2.39996),side=i%2?-1:1;
      let x,y,angle,scale=1;
      if(plan.fx==='confetti'){
        const a=i/(count-1)*Math.PI;
        x=cx+Math.cos(a)*(210+(i%3)*11)*u;
        y=cy+53-(74+Math.sin(a)*102+i%4*9)*4*u*(1-u)+137*u;
        angle=i*39+u*550;scale=.86+.21*Math.sin(17*u+i);
      }else if(plan.fx==='shine'){
        const r=(cx===320?115:55)+46*(1-(1-u)**3);
        x=cx+Math.cos(phi)*r;y=cy+Math.sin(phi)*r*.8-18*u;
        scale=(.6+.24*(i%3))*Math.sin(Math.PI*u);angle=25*wave(u,0,1);
      }else{
        x=cx+side*(73+i%3*23+20*Math.sin(i+u*3));
        y=cy+42-(101+17*(i%4))*u;angle=side*(9+12*Math.sin(4*u+i));scale=.67+i%3*.25;
      }
      transform(node,translate(x,y)+rotate(angle)+' scale('+number(scale)+')');
      fade(node,windowed(u,0,.10,.62,1)*plan.amount/100);
    });
  };
}
