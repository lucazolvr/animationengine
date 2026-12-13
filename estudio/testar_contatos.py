"""Regressões para a montagem, o motor e a auditoria de contatos da skill."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parents[1]
skill = repo / '.agents/skills/animar-mascote'
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as w:
    root = Path(tmp)
    package = root/'skill.zip'
    subprocess.run([sys.executable, skill/'scripts/empacotar.py', package], check=True)
    with zipfile.ZipFile(package) as bundle:
        bundle.extractall(root)
    standalone = root/'animar-mascote'
    fixture = standalone/'assets/articulacoes.json'
    tool = [sys.executable, standalone/'scripts/animar.py']
    dst = root/'teste'
    subprocess.run(tool+[fixture,'--out',dst,'--fps','60','--strict-contacts'],check=True)
    report = json.loads((dst/'contatos.json').read_text())
    assert report['falhas']==0 and report['silhueta'][0]['quadros']==97
    assert report['cenas'][0]['instantes']>=97
    project = json.loads((dst/'projeto.json').read_text())
    assert project['clips'][0]['pins']==project['custom'][0]['pins']
    # Explicit sides only. Unmarked props or two candidates stay unlinked.
    def parents(names):
        svg = root/'exemplo.svg'
        svg.write_text('<svg viewBox="0 0 320 320">'+''.join(
          f'<g aria-label="{name}"><circle cx="80" cy="80" r="10"/></g>' for name in names)+'</svg>')
        src = root/'ficha.json'
        src.write_text(json.dumps({'source':svg.name,'autoRig':True}))
        out = subprocess.check_output(tool+[src,'--inspect'])
        return [layer.get('parent') for layer in json.loads(out)['layers']]
    assert parents(['Corpo','Braço E','Mão E','Perna D','Pé D','Mão D','Tênis','Left forearm'])==[
      None,'part0','part7','part0','part3',None,None,'part1']
    assert parents(['Body','Arm L','Left arm','Hand L','Left foot'])[-2:]==[None,None]
    browser=w.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    p=browser.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.message))
    p.set_content((dst/'estudio.html').read_text())
    p.evaluate("""async ()=>{
      const assert=(a,msg)=>{if(!a)throw Error(msg)};
      const invalid=change=>{
        const bad=clone(project);change(bad);
        try{validateProject(bad)}catch{return}
        throw Error('Esperava rejeição de '+change)
      };
      invalid(p=>p.layers[5].parent='part0');
      invalid(p=>p.layers[0].span.end=[347,197]);
      invalid(p=>p.layers[0].span.to='part999');
      invalid(p=>p.clips[0].pins[0].target='part0');
      invalid(p=>p.clips[0].pins[0].at=[1,NaN]);
      invalid(p=>p.clips[0].pins.push(p.clips[0].pins[1]));
      invalid(p=>p.connected=['part0','part0']);
      const rig=engine(document.createElement('div'),project,'',true);
      const c=project.clips[0],node=k=>rig.svg.querySelector('#part'+k);
      const world=k=>poseMatrix(node(k).parentNode.parentNode).multiply(poseMatrix(node(k).parentNode)).multiply(poseMatrix(node(k)));
      const at=(k,pt)=>xy(world(k),pt);
      // A moving root, an animated parent and a non-pivot point on a rotated prop.
      const moving=clone(c);
      moving.tracks.animal=[{...basePose(),t:0,x:16,y:-2,angle:13}];
      for(const t of [.58,.43,.74,.19,.58]){
        rig.render(moving,t,0,true);
        assert(separation(at(3,[295,310]),[295,310])<.01,'sola');
        assert(separation(at(5,[400,181]),at(4,[400,181]))<.01,'objeto');
        assert(separation(at(0,[400,181]),at(5,[400,181]))<.01,'pulso');
        assert(separation(at(0,[347,197]),at(2,[347,197]))<.01,'ombro');
      }
      rig.render(c,.5,0,true);
      const wrist=at(5,[400,181]);
      rig.render({...c,action:'interromper',pins:[]},0,0,false);
      assert(separation(at(5,[400,181]),wrist)<.02,'interrupção da pegada');
      const wrong=clone(project);
      wrong.clips[0].pins.shift();
      const drift=auditContacts(wrong,60);
      assert(drift.falhas>0&&drift.cenas[0].medidas.some(m=>m.primeiraFalha),'checagem independente de contato');
      const reach=clone(project);
      reach.layers[0].span.range=[1,5];
      assert(auditContacts(reach).falhas>0,'alcance excedido');
      const hidden=clone(project);
      hidden.clips[0].tracks.part5=[{...basePose(),alpha:0,t:0}];
      assert(auditContacts(hidden).falhas>0,'mão oculta');
      const broken=clone(project);
      broken.vector=broken.vector.replace('cx="240"','cx="300"');
      assert(!auditContacts(broken).falhas,'pivôs alinhados');
      assert((await reviewContacts(broken,12)).silhueta[0].falhas>0,'arte deslocada');
    }""")
    # CSS animation playback can drift even when rig-space checks pass.
    p.set_content('<style>body{margin:0}</style>'+(dst/'animacao.svg').read_text())
    assert p.evaluate("""()=>{
      const animations=document.getAnimations();
      if(!animations.length)return false;
      animations.forEach(a=>a.pause());
      const at=(i,x,y)=>new DOMPoint(x,y).matrixTransform(document.getElementById('part'+i).getCTM());
      const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
      for(let f=0;f<96;f++){
        animations.forEach(a=>a.currentTime=f*1000/60);
        if(dist(at(0,400,181),at(5,400,181))>.05)return false;
        if(dist(at(3,295,310),{x:295,y:310})>.05)return false;
        if(f>=18&&f<=78&&dist(at(5,400,181),at(4,400,181))>.05)return false;
      }
      return true;
    }""")
    p.set_content('<div id="target"></div><script>'+(repo/'motor-mascotes.js').read_text()+'</script>')
    p.evaluate("""pr=>{
      MotorMascotes.validar(pr);
      const bot=MotorMascotes.montar(document.getElementById('target'),pr);
      if(!bot.evento('Segurar'))throw Error('Evento');
    }""",project)
    p.wait_for_timeout(160)
    assert not errors,errors
    browser.close()
    broken=json.loads(fixture.read_text())
    broken['scenes'][0]['pins'].pop(0)
    bad=fixture.parent/'defeito.json'
    bad.write_text(json.dumps(broken))
    fail=subprocess.run(tool+[bad,'--out',root/'erro','--strict-contacts'],capture_output=True)
    assert fail.returncode and json.loads((root/'erro/contatos.json').read_text())['falhas']>0
    print('Apoio, pegada, alcance, interrupção, silhueta e validação da skill portátil OK')
