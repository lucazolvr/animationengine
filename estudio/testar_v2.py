"""Verifica a API, editor, saída e instalação da skill, sem buscar recursos externos."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parents[1]
skill = repo / '.agents/skills/animar-mascote'
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    errors=[]
    def tab(html):
        q=b.new_page(viewport={'width':1240,'height':900})
        q.set_default_timeout(6000)
        q.on('pageerror',lambda err:errors.append(str(err)))
        q.set_content(html)
        return q
    p=tab((repo/'estudio.html').read_text(encoding='utf8'))
    p.select_option('#actor','2')
    p.click('.mapping summary')
    p.select_option('#rigPiece','part1')
    p.select_option('#rigParent','part0')
    p.check('#spring')
    p.select_option('#rigPiece','part0')
    p.select_option('#rigParent','part1')
    assert p.evaluate('!project.layers[0].parent && project.layers[1].parent==="part0" && project.layers[1].spring.strength===55')
    p.click('#contextual')
    p.fill('#intent','Regar a horta')
    assert p.input_value('#idea')=='cuidar'
    p.select_option('#hero','part0')
    p.select_option('#prop','part6')
    p.click('#dialogContent button.primary')
    p.wait_for_selector('dialog',state='hidden')
    assert p.evaluate("project.clips.at(-1).motion.fx==='water' && project.events.at(-1).name==='Regar a horta'")
    p.click('#changeGesture')
    p.select_option('#part','part0')
    p.click('.refine summary')
    p.check('#onion')
    assert p.locator('#rig .ghost>div').count()==2
    p.select_option('#curve','custom')
    p.click('#impact')
    p.click('#copyTrack')
    original=p.evaluate("document.querySelector('#keys').innerText")
    p.click('#reverseTrack')
    assert p.evaluate("document.querySelector('#keys').innerText")!=original
    p.click('#pasteTrack')
    assert p.evaluate("document.querySelector('#keys').innerText")==original
    for width in [360,1200]:
        p.set_viewport_size({'width':width,'height':900})
        assert p.evaluate('modal.scrollWidth<=modal.clientWidth+1')
    p.click('#save')
    p.wait_for_selector('dialog',state='hidden')
    assert p.evaluate("""()=>{
      const c=project.clips.at(-1);
      validateProject(project);
      return c.markers.some(m=>m.t===.5)&&c.tracks.part0.some(k=>k.curve)
    }""")
    print('Editor, hierarquia, comparação de poses, contexto e curvas OK')
    p.evaluate("""()=>{
      const ok=(n,msg)=>{if(!n)throw Error(msg)};
      const fails=f=>{try{f()}catch{return true}return false};
      const src=clone(project);
      const c=src.clips.at(-1);
      const x=engine(document.createElement('div'),src,'',true);
      const pose=t=>{x.render(c,t,0,true);return x.svg.querySelector('#part1').getAttribute('transform')};
      const mid=pose(.38);pose(.23);pose(.94);
      ok(mid===pose(.38)&&!mid.includes('NaN'),'seek');
      src.layers[1].spring.strength=0;
      ok(mid!==pose(.38),'mola');
      ok(pose(.38).startsWith(x.svg.querySelector('#part0').getAttribute('transform')),'parent');
      src.layers[0].parent='part1';
      ok(fails(()=>validateProject(src)),'ciclo');
      src.layers[0].parent='part511';
      ok(fails(()=>validateProject(src)),'pai');
      delete src.layers[0].parent;
      c.tracks.part0[0].curve=[1.2,0,0,1];
      ok(fails(()=>validateProject(src)),'curva');
      delete c.tracks.part0[0].curve;
      src.layers=Array.from({length:128},(_,i)=>({name:'Peça '+i,px:320,py:210}));
      src.vector='<svg viewBox="0 0 100 100">'+'<g><circle r="8" cx="50" cy="50"/></g>'.repeat(128)+'</svg>';
      src.events=Array.from({length:256},(_,i)=>({name:'E'+i,action:'bow'}));
      validateProject(src);
      src.events.push({name:'excesso',action:'bow'});
      ok(fails(()=>validateProject(src)),'limite');
      const z=engine(document.createElement('div'),project,'');
      for(const fx of Object.keys(fxNames).filter(k=>!['auto','off'].includes(k))){
        const a={...c,motion:{fx,count:12}};
        z.render(a,.46,0,true);
        ok(z.svg.querySelectorAll('[data-effect="'+fx+'"] > :not([opacity="0"])').length===12,fx)
      }
    }""")
    print('Amostragem da mola, limites e oito efeitos OK')
    js=(repo/'motor-mascotes.js').read_text(encoding='utf8')
    q=tab('<div id="a"></div><script>'+js+'</script>')
    assert q.evaluate("""()=>{
      const api=MotorMascotes;
      const p=api.criar('lume');
      p.machine={initial:'idle',states:{
        idle:{on:{buscar:'wait'}},wait:{event:p.events[0].name,on:{ok:'done',cancelar:'idle'}},
        done:{event:p.events[1].name,after:'idle',on:{}}
      }};
      p.events[1].settings={duration:.4};
      const m=window.m=api.montar(document.getElementById('a'),p);
      return !m.sinal('ok')&&m.sinal('buscar')&&m.sinal('cancelar')&&m.sinal('buscar')&&m.sinal('ok')&&
        m.estadoAtual()==='done'&&api.movimentos().length===17&&api.sugerir({event:'Festa'})[0].id==='celebrar'&&
        api.compor(p,{event:'Tentar de novo',template:'corrigir'}).motion.body==='recoil';
    }""")
    q.wait_for_function("m.estadoAtual()==='idle'")
    q.evaluate("m.destruir()")
    print('API e transições com interrupção OK')
    root=Path(tmp)/'animar-mascote'
    shutil.copytree(skill,root)
    shutil.copyfile(repo/'estudio.html',root/'assets/estudio.html')
    def run(source,dest):
        out=Path(tmp)/dest
        subprocess.run([sys.executable,root/'scripts/animar.py',source,'--out',out],check=True,cwd=tmp,stdout=subprocess.DEVNULL)
        ET.parse(out/'animacao.svg')
        result=json.loads((out/'revisao.json').read_text(encoding='utf8'))
        assert all(r['poses_distintas']>1 for r in result)
        e=tab((out/'estudio.html').read_text(encoding='utf8'))
        assert e.evaluate('project.clips.length')==len(result)
        e.close()
        return out
    run(root/'assets/exemplo.json','test')
    shutil.copyfile(repo/'estudio/pingo/pingo.svg',Path(tmp)/'camadas.svg')
    source=Path(tmp)/'teste.json'
    source.write_text(json.dumps(dict(source='camadas.svg',scenes=[dict(event='Explorar jardim',target='part0',prop='part6')])) )
    custom=run(source,'svg')
    v=tab((custom/'player.html').read_text(encoding='utf8'))
    assert v.evaluate("mascote.evento('Explorar jardim')")
    assert not errors,errors
    print('Skill isolada, SVG de entrada, HTML interativo e JSON reaberto OK')
    b.close()
