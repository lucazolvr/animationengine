"""Verifica a pegada na instalação isolada, na biblioteca e no SVG final."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parents[1]
skill = repo / '.agents/skills/animar-mascote'

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as w:
    root = Path(tmp)
    package = root / 'skill.zip'
    subprocess.run([sys.executable, skill/'scripts/empacotar.py', package], check=True)
    with zipfile.ZipFile(package) as bundle:
        bundle.extractall(root)
    standalone = root / 'animar-mascote'
    out = root / 'teste'
    tool = [sys.executable, standalone/'scripts/animar.py', standalone/'assets/pegada.json']
    subprocess.run(tool+['--out',out,'--fps','60','--strict-contacts'],check=True)
    report = json.loads((out/'contatos.json').read_text())
    assert report['falhas']==0 and report['pegadas'][0]['amostras']==59
    assert report['cenas'][0]['maos'][0]['dedos']==4
    project = json.loads((out/'projeto.json').read_text())
    assert project['clips'][0]['pins']==project['custom'][0]['pins']
    browser=w.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    p=browser.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.message))
    p.set_content((out/'estudio.html').read_text())
    p.evaluate("""async ()=>{
      const assert=(a,msg)=>{if(!a)throw Error(msg)};
      const invalid=change=>{
        const bad=clone(project);change(bad);
        try{validateProject(bad)}catch{return}
        throw Error('Esperava rejeição de '+change)
      };
      const pin=p=>p.clips[0].pins[0];
      invalid(p=>p.hands[0].count=5);
      invalid(p=>p.hands[0].digits[0]=['part2']);
      invalid(p=>p.hands[0].digits[2]=['part4']);
      invalid(p=>pin(p).axis.at=pin(p).at);
      invalid(p=>pin(p).axis.point=pin(p).point);
      invalid(p=>pin(p).grip={front:'part2',back:'part5'});
      invalid(p=>pin(p).grip.minPixels=0);
      invalid(p=>p.layers[5].basis=NaN);
      const duplicate=clone(project);
      duplicate.hands[0].count=3;
      duplicate.hands[0].digits=[['part1','part3'],['part2'],['part5']];
      validateProject(duplicate);
      const doubled=auditContacts(duplicate,24).cenas[0].maos[0];
      assert(doubled.falhas&&doubled.primeiraFalha.dedo===1,'dois dedos ocupando o mesmo lugar');
      const hidden=clone(project);
      hidden.clips[0].tracks.part1=[{...basePose(),alpha:0,t:0}];
      assert(auditContacts(hidden,24).falhas,'dedo sumiu');
      const badArt=clone(project);
      badArt.vector=badArt.vector.replace('x="106"','x="40"');
      assert(!auditContacts(badArt).falhas,'pivôs permanecem corretos');
      const check=await reviewContacts(badArt,12);
      assert(check.pegadas[0].falhas&&check.pegadas[0].minFrentePx===0&&check.pegadas[0].minTrasPx>40,'polegar fora da peça');
      const wrong=clone(project);
      wrong.clips[0].tracks.part2=[{...basePose(),x:-80,t:0}];
      assert((await reviewContacts(wrong,12)).pegadas[0].minTrasPx===0,'dedo de trás fora da peça');
      const plain=clone(project),rule=pin(plain);
      plain.clips[0].checks=[clone(rule)];delete rule.axis;
      assert(auditContacts(plain,24).cenas[0].medidas.some(m=>m.nome.includes('segundo')&&m.falhas),'giro perdido');
      const moving=clone(project);
      moving.layers[0].parent='part1';
      delete moving.layers[1].parent;
      delete moving.hands;
      delete pin(moving).grip;
      const c=moving.clips[0];
      c.tracks.part1=[{...basePose(),angle:30,x:20,t:0}];
      const rig=engine(document.createElement('div'),moving,'',true);
      const at=(i,pt)=>xy(poseMatrix(rig.svg.querySelector('#part'+i)),pt);
      rig.render(c,.53,0,true);
      const points=[[304,219],[304,195]];
      const start=points.map(pt=>at(0,pt));
      points.forEach((pt,i)=>assert(separation(start[i],at(4,pt))<.01,'dois pontos com um pai girado'));
      rig.render({...c,pins:[],action:'soltar'},0,0,false);
      points.forEach((pt,i)=>assert(separation(at(0,pt),start[i])<.03,'interrupção do giro'));
      const local=clone(project);
      local.layers[5].basis=90;
      local.clips[0].tracks.part5=[{...basePose(),t:0,sy:50}];
      const actor=engine(document.createElement('div'),local,'',true);
      actor.render(local.clips[0],0,0,true);
      const m=poseMatrix(actor.svg.querySelector('#part5'));
      assert(Math.abs(m.a-.5)<.001&&Math.abs(m.d-1)<.001,'eixo local do dedo');
    }""")
    p.set_content((out/'animacao.svg').read_text())
    p.evaluate("""()=>{
      const animations=document.getAnimations();
      if(!animations.length)throw Error('SVG sem movimento');
      animations.forEach(a=>a.pause());
      for(let f=32;f<=88;f++){
        animations.forEach(a=>a.currentTime=f*1000/60);
        for(const y of [219,195]){
          const point=id=>new DOMPoint(304,y).matrixTransform(document.getElementById(id).getCTM());
          const a=point('part0'),b=point('part4');
          if(Math.hypot(a.x-b.x,a.y-b.y)>.04)throw Error('deslizamento no SVG');
        }
      }
    }""")
    p.set_content('<div id="target"></div><script>'+(repo/'motor-mascotes.js').read_text()+'</script>')
    p.evaluate("""pr=>{
      MotorMascotes.validar(pr);
      const bot=MotorMascotes.montar(document.getElementById('target'),pr);
      if(!bot.evento('Pegar'))throw Error('Evento');
    }""",project)
    p.wait_for_timeout(120)
    assert not errors,errors
    browser.close()
    print('Dedos, eixo local, dois contatos, oclusão, interrupção e SVG OK')
