
(() => {
  'use strict';
  const root = document.querySelector('#lume-demo');
  if (!root || root.dataset.ready) return;
  // Snapshot the standalone file before the live preview creates its second avatar.
  const sourceHTML='<!doctype html>\n'+document.documentElement.outerHTML;
  const download=root.querySelector('.ld-download');
  download.href=URL.createObjectURL(new Blob([sourceHTML],{type:'text/html;charset=utf-8'}));
  root.dataset.ready = 'true';
  const hero = root.querySelector('.ld-hero');
  const particles = root.querySelector('.ld-particles');
  const status = root.querySelector('.ld-status');
  const states = [...root.querySelectorAll('[data-bot-state]')];
  const themes = [...root.querySelectorAll('[data-appearance-choice]')];
  const glossInput = root.querySelector('#lume-gloss');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  const captions = {
    idle: 'Oi! Estou por aqui.', thinking: 'Só um instante, estou pensando…',
    working: 'Cuidando dos detalhes…', waiting: 'Tudo pronto. Aguardo você.',
    blocked: 'Ops! Vamos tentar de novo?', done: 'Prontinho! Deu tudo certo.',
    curious: 'O que tem aí?', surprised: 'Opa! Essa eu não esperava.',
    affectionate: 'Que carinho bom.', wink: 'Uma piscadinha só pra você.'
  };
  // Pose dimensions use the illustration's 1254-unit coordinate system.
  const neutral = {tilt:0, left:1, right:0, gazeX:0, gazeY:0, follow:1,
    eyeRise:0, rightRise:0, mouthX:0, mouthY:0, mouthW:1, mouthH:1, mouthAngle:0, round:0, blush:0};
  const poses = {
    idle: {left:.88,right:.88,gazeX:0,gazeY:1,mouthW:.8,mouthH:.73},
    thinking: {left:.83,right:.78,gazeX:-13,gazeY:-19,eyeRise:-9,rightRise:-8,tilt:-1.8,mouthW:.49,mouthH:.46,mouthX:18,mouthAngle:7,follow:.15},
    working: {left:.81,right:.8,gazeX:0,gazeY:13,eyeRise:6,rightRise:6,mouthW:.65,mouthH:.58,follow:.35},
    waiting: neutral,
    blocked: {left:.86,right:.77,gazeX:-12,gazeY:9,rightRise:9,mouthX:9,mouthY:7,mouthW:.58,mouthH:.31,mouthAngle:13,tilt:-1.4,blush:.55},
    done: {left:0,right:0,mouthW:1.13,mouthH:1.15,blush:.48},
    curious: {left:1.01,right:.88,gazeX:9,gazeY:-5,eyeRise:-11,rightRise:5,tilt:2.5,mouthX:8,mouthW:.77,mouthH:.76,mouthAngle:-5},
    surprised: {left:1.06,right:1.06,gazeX:0,gazeY:0,eyeRise:-9,rightRise:-9,round:1,mouthY:16},
    affectionate: {left:0,right:0,mouthW:.79,mouthH:.8,blush:1,tilt:2},
    wink: {left:1.05,right:0,eyeRise:-5,rightRise:5,mouthW:1.05,mouthAngle:-7,blush:.48,tilt:-1.6}
  };
  for(const state of Object.keys(poses)) poses[state]={...neutral,...poses[state]};

  const svg = hero.querySelector('svg');
  const mini=svg.cloneNode(true);
  // All textures are declared once in the main SVG; both instances reference them.
  mini.querySelector('defs').remove();
  root.querySelector('.ld-mini-avatar').append(mini);
  const avatars=[svg,mini].map(pic=>{
    const node=cls=>pic.querySelector('.'+cls);
    return {body:node('bottle'),glass:node('glass'),face:node('features'),
      eyes:[...pic.querySelectorAll('.eye')].map(el=>({
        group:el,open:el.querySelector('.opened'),closed:el.querySelector('.closed'),
        pupil:el.querySelector('.pupil')
      })),
      mouth:node('mouth-pose'),smile:node('smile'),round:node('round'),blush:node('blush')};
  });

  let chosen = 'idle', mood = 'idle', entered = 0, resetTimer;
  let time = 0, frame = 0, last = 0, visible = true, customTheme = false;
  let targetX = 0, targetY = 0, lookX = 0, lookY = 0, lean = 0;
  let blinkAt = 2200, blinkStart = -1000, jumpStart = -2000, jumpHeight = 32;
  const face = {...neutral};

  function show(next, instant = false) {
    mood = next;
    entered = time;
    root.dataset.state = next;
    if (status.textContent !== captions[next]) status.textContent = captions[next];
    if (instant || reduced.matches) Object.assign(face, poses[next]);
    resume();
  }
  function restore() {
    clearTimeout(resetTimer);
    show(chosen);
  }
  function temporary(next, duration) {
    clearTimeout(resetTimer);
    show(next);
    resetTimer = setTimeout(restore, duration);
  }
  function burst(hearts = false) {
    particles.replaceChildren();
    if (reduced.matches) return;
    const count = hearts ? 3 : 7;
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('span');
      dot.className = hearts ? 'ld-particle ld-heart' : 'ld-particle';
      if (hearts) dot.textContent = '♥';
      const theta = -Math.PI + (i + .5) / count * Math.PI;
      const distance = (hearts ? 68 : 92) + Math.random()*18;
      dot.style.setProperty('--particle-x', Math.cos(theta)*distance + 'px');
      dot.style.setProperty('--particle-y', (Math.sin(theta)*distance-45) + 'px');
      dot.style.animationDelay = 38*i + 'ms';
      dot.addEventListener('animationend', () => dot.remove(), {once:true});
      particles.append(dot);
    }
  }
  function jump(height) {
    if (!reduced.matches) { jumpStart = time; jumpHeight = height; }
  }
  function setState(next) {
    if (!Object.hasOwn(captions,next)) return false;
    clearTimeout(resetTimer);
    chosen = next;
    states.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.botState === next)));
    show(next);
    if (next === 'done') { jump(30); burst(); }
    if (next === 'surprised') jump(14);
    if (next === 'affectionate') burst(true);
    return true;
  }
  function react() {
    temporary('done',1650);
    jump(34);
    burst();
  }
  function setGloss(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return;
    const percent = Math.round(clamp(n,0,100));
    glossInput.value = String(percent);
    root.querySelector('#lume-gloss-value').textContent = percent + '%';
    glossInput.setAttribute('aria-valuetext', percent + ' por cento');
    const delta=(percent-70)/100;
    for (const avatar of avatars) avatar.glass.style.filter = percent===70 ? 'none' :
      'contrast('+(1+.48*delta)+') brightness('+(1+.18*delta)+')';
  }
  function appearance(value) {
    root.dataset.appearance = value;
    themes.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.appearanceChoice === value)));
  }

  // Native clicks cover touch, mouse, Enter, Space and assistive technology.
  let press = null, holdTimer, held = false, skipClick = false, lastTap = -2000;
  const playButtons = [hero, root.querySelector('.ld-launcher')];
  function aim(event) {
    const box = hero.getBoundingClientRect();
    targetX = clamp((event.clientX-box.left-box.width/2)/(box.width*.7),-1,1);
    targetY = clamp((event.clientY-box.top-box.height*.61)/(box.height*.55),-1,1);
  }
  function cancelPress(cancelled) {
    clearTimeout(holdTimer);
    if (!press) return;
    if (held) {
      if (cancelled) restore();
      else temporary('affectionate',1000);
    }
    skipClick = cancelled || held;
    press = null;
    held = false;
  }
  function startPress(key,x,y) {
    if (press) return;
    skipClick = false;
    press = {key,x,y};
    holdTimer = setTimeout(() => {
      held = true;
      lastTap = -2000;
      clearTimeout(resetTimer);
      show('affectionate');
      burst(true);
    },480);
  }
  hero.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary) return;
    aim(e);
    startPress(e.pointerId,e.clientX,e.clientY);
  });
  hero.addEventListener('contextmenu', e => { if (press || held) e.preventDefault(); });
  root.addEventListener('pointermove', e => {
    if (!e.isPrimary) return;
    if (e.pointerType === 'mouse' || press) aim(e);
    if (press?.key === e.pointerId && Math.hypot(e.clientX-press.x,e.clientY-press.y)>14) cancelPress(true);
  },{passive:true});
  root.addEventListener('pointerleave', () => {targetX=0;targetY=0;});
  window.addEventListener('pointerup', e => {
    if (press?.key===e.pointerId) cancelPress(false);
    if (e.pointerType !== 'mouse') {targetX=0;targetY=0;}
  });
  window.addEventListener('pointercancel', e => {
    if (press?.key===e.pointerId) cancelPress(true);
    targetX=0;targetY=0;
  });
  hero.addEventListener('keydown', e => { if (e.code==='Space' && !e.repeat) startPress('space',0,0); });
  hero.addEventListener('keyup', e => {if (e.code==='Space' && press?.key==='space') cancelPress(false);});
  hero.addEventListener('blur', () => cancelPress(true));
  for (const button of playButtons) button.addEventListener('click', () => {
    if (button===hero && skipClick) {skipClick=false;return;}
    const now=performance.now();
    if (now-lastTap < 360) {lastTap=-2000;temporary('wink',1120);}
    else {lastTap=now;react();}
  });
  states.forEach(b => b.addEventListener('click', () => setState(b.dataset.botState)));
  themes.forEach(b => b.addEventListener('click', () => {customTheme=true;appearance(b.dataset.appearanceChoice);}));
  glossInput.addEventListener('input', () => setGloss(glossInput.value));
  dark.addEventListener('change', () => {if (!customTheme) appearance(dark.matches?'dark':'light');});

  // Crouch, take-off, ballistic flight, landing and one smaller rebound.
  function hopPose(ms) {
    const arc = u => 4*u*(1-u);
    if (ms < 100) {const v=Math.sin(ms/100*Math.PI/2);return [2*v,.095*v];}
    if (ms < 445) {
      const u=(ms-100)/345;
      return [-jumpHeight*arc(u), -.055*Math.sin(Math.min(1,u*4)*Math.PI)];
    }
    if (ms < 535) {const u=(ms-445)/90;return [1.2*Math.sin(u*Math.PI),.10*Math.sin(u*Math.PI)];}
    if (ms < 705) {const u=(ms-535)/170;return [-jumpHeight*.18*arc(u),-.022*arc(u)];}
    if (ms < 795) {const u=(ms-705)/90;return [0,.028*Math.sin(u*Math.PI)];}
    return [0,0];
  }
  function lid(ms) {
    if (ms<0 || ms>=165) return 1;
    return 1-.94*Math.pow(Math.sin(Math.PI*ms/165),1.3);
  }
  function draw(now) {
    frame=0;
    if (!root.isConnected || !visible || document.hidden) { last=0; return; }
    const still=reduced.matches;
    const dt=last?Math.min(50,now-last):16;
    last=now;
    time+=dt;
    const t=time/1000;
    const mix=still?1:1-Math.exp(-dt/83);
    const follow=still?1:1-Math.exp(-dt/155);
    for (const key of Object.keys(neutral)) face[key]+=(poses[mood][key]-face[key])*mix;
    lookX+=((still?0:targetX)-lookX)*follow;
    lookY+=((still?0:targetY)-lookY)*follow;
    const isMoving = !still;
    const age=(time-entered)/1000;
    const workScan=isMoving && mood==='working' ? Math.sin(t*2.4) : 0;
    let head=face.tilt+lookX*1.9*face.follow+workScan*.75;
    if(isMoving && mood==='affectionate') head+=Math.sin(age*2.7)*1.1;
    lean+=(head-lean)*follow;
    let [jumpY,squash]=isMoving?hopPose(time-jumpStart):[0,0];
    if(isMoving && mood==='blocked' && age<.6) squash+=.023*Math.sin(age/.6*Math.PI)**2;
    const bob=isMoving ? Math.sin(t*1.64)*2.2 : 0;
    // The complete glass silhouette moves as one piece, including the seated cap.
    const y=jumpY*3+bob;
    if(isMoving && time>=blinkAt) {blinkStart=time;blinkAt=time+2900+Math.random()*2350;}
    // Both pupils fixate on one target and stay inside an ellipse within the whites.
    const wantedX=face.gazeX+lookX*20*face.follow+workScan*9;
    const wantedY=face.gazeY+lookY*21*face.follow;
    const travel=Math.max(1,Math.hypot(wantedX/22,wantedY/25));
    const gazeX=wantedX/travel, gazeY=wantedY/travel;
    const fmt=n=>Number(n.toFixed(3));
    for (const a of avatars) {
      a.body.setAttribute('transform',`translate(0 ${fmt(y)}) rotate(${fmt(lean)} 625 1090) translate(625 1109) scale(${fmt(1+squash*.62)} ${fmt(1-squash)}) translate(-625 -1109)`);
      a.face.setAttribute('transform',`translate(${fmt(lookX*3.3*face.follow)} ${fmt(lookY*2.4*face.follow)})`);
      a.eyes.forEach((eye,i)=>{
        const cx=i?766:478;
        const openness=(i?face.right:face.left)*(still?1:lid(time-blinkStart-i*12));
        const openMix=clamp((openness-.16)/.35,0,1);
        const eyeHeight=Math.max(.15,openness);
        // Raise the closed right lid to the wink position, then level both open eyes.
        const cy=i ? 701+15*clamp(face.right/.7,0,1) : 716;
        const rise=i?face.rightRise:face.eyeRise;
        eye.group.setAttribute('transform',`translate(${cx} ${fmt(cy+rise)})`);
        eye.open.setAttribute('opacity',fmt(openMix));
        eye.open.setAttribute('transform',`scale(${i?.97:1} ${fmt(eyeHeight)})`);
        eye.closed.setAttribute('opacity',fmt(1-openMix));
        eye.closed.setAttribute('transform',`scale(${i?1:.92} ${fmt(1-openMix*.45)})`);
        // The lid occludes the pupil during blinks instead of stretching the painted iris.
        eye.pupil.setAttribute('transform',`translate(${fmt(96+gazeX)} ${fmt(130+gazeY)}) scale(1 ${fmt(1/eyeHeight)})`);
      });
      a.mouth.setAttribute('transform',`translate(${fmt(643+face.mouthX)} ${fmt(864+face.mouthY)}) rotate(${fmt(face.mouthAngle)})`);
      a.smile.setAttribute('transform',`scale(${fmt(face.mouthW)} ${fmt(face.mouthH)})`);
      a.smile.setAttribute('opacity',fmt(1-face.round));a.round.setAttribute('opacity',fmt(face.round));
      a.blush.setAttribute('opacity',fmt(face.blush*.68));
    }
    if(!still) resume();
  }
  function resume() {
    if (!frame && visible && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function stopFrame() {cancelAnimationFrame(frame);frame=0;last=0;}
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible=entry.isIntersecting;
      if (visible) resume(); else stopFrame();
    }).observe(root);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {cancelPress(true);stopFrame();}
    else resume();
  });
  reduced.addEventListener('change', () => { jumpStart=-2000;particles.replaceChildren();resume(); });
  setGloss(70);
  appearance(dark.matches?'dark':'light');
  show('idle',true);
  root.lume=Object.freeze({setState,setGloss,react});
})();
