"""Regressões do relógio, slots, vínculos de tela e SVG nos players distribuídos."""
import base64
import io
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT/'.agents/skills/animar-mascote'
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    out = Path(tmp)
    subprocess.run([sys.executable, SKILL/'scripts/animar.py', SKILL/'assets/objetos.json',
                    '--out',out,'--strict-contacts'],check=True)
    p = json.loads((out/'projeto.json').read_text())
    assert len(p['accessories'])==4
    assert len({l['name'] for l in p['layers']})==len(p['layers'])
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    errors = []
    for library in (True,False):
        q = browser.new_page(viewport={'width':1100,'height':800})
        q.on('pageerror',lambda e:errors.append(str(e)))
        q.set_content("""<style>*{margin:0}body{height:1800px}#host{width:640px;height:430px}
          #dest{position:absolute;width:20px;height:20px;left:390px;top:171px}</style>
          <div id="host"></div><div id="other"></div><div id="dest"></div>""")
        q.add_script_tag(path=ROOT/'motor-mascotes.js' if library else out/'componente.js')
        q.evaluate("""p=>{
          window.project=p;
          window.mount=window.MotorMascotes?(el=>MotorMascotes.montar(el,p)):MascoteExportado.montar;
          const raf=requestAnimationFrame;
          window.cycles=0;
          window.requestAnimationFrame=f=>raf(t=>{cycles++;f(t)});
          window.old=mount(host);
          window.actor=mount(host);
          window.second=mount(other);
          window.log=[];
          window.on=type=>actor.assinar(type,e=>log.push(e));
          window.off=on('marcador');on('conclusao');on('interrupcao');
        }""",p)
        assert q.evaluate("""()=>{
          old.destruir();old.reproduzir();old.continuar();old.repouso();old.liberar();
          return !old.evento('Selfie')&&!old.reagir('Selfie')&&!old.velocidade(2)
            &&!old.pose('Selfie',.5)&&!old.corpo('jump')&&!old.olhar(0,1)&&!old.humor('sad')
            &&!old.slot('placar','x')&&!old.efeito('hearts')&&!old.estado().rodando
            &&host.shadowRoot.querySelectorAll('button').length===1;
        }""")
        for command in ["actor.repouso()", "actor.pose('Selfie',.46)", "actor.pausar()"]:
            q.evaluate(command)
            q.wait_for_timeout(120)
            n=q.evaluate('cycles')
            q.wait_for_timeout(550)
            assert q.evaluate('cycles')==n, command
        q.evaluate("actor.repouso();actor.efeito('hearts')")
        q.wait_for_timeout(250)
        assert q.locator('#host [data-effect="hearts"][opacity="1"]').count()==1
        q.evaluate("actor.liberar();actor.evento('Selfie');actor.velocidade(2)")
        q.wait_for_timeout(100)
        q.evaluate("actor.pausar()")
        t=q.evaluate('actor.estado().tempo')
        q.wait_for_timeout(130)
        assert q.evaluate('actor.estado().tempo')==t
        q.evaluate('actor.continuar();actor.continuar()')
        q.wait_for_function("log.some(e=>e.tipo==='conclusao')",timeout=3500)
        assert q.evaluate('log.map(e=>e.marcador)')==['Preparar','Flash','Mostrar',None]
        q.evaluate("""()=>{log.length=0;actor.evento('Selfie');actor.evento('Folhear')}""")
        q.wait_for_function("log.length===3",timeout=3000)
        assert q.evaluate("log.map(e=>e.tipo)")==['interrupcao','marcador','conclusao']
        assert q.evaluate("log[1].marcador")== 'Entregar'
        q.evaluate("""()=>{log.length=0;actor.pose('Selfie',.5);actor.continuar()}""")
        q.wait_for_function("log.length>0")
        assert q.evaluate('log.map(e=>e.tipo)')==['conclusao']
        q.emulate_media(reduced_motion='reduce')
        q.evaluate("actor.repouso();log.length=0;actor.evento('Selfie')")
        q.wait_for_function('log.length===4',timeout=1500)
        assert q.evaluate("log.every(e=>e.reduzido)&&!actor.estado().rodando")
        q.evaluate("""()=>{log.length=0;actor.assinar('marcador',e=>{
            if(e.marcador==='Preparar')actor.evento('Anotar')
        });actor.evento('Selfie')}""")
        q.wait_for_function("log.some(e=>e.cena==='Anotar')")
        assert q.evaluate("!log.some(e=>e.marcador==='Flash')")
        assert q.evaluate('off()&&!off()')
        q.emulate_media(reduced_motion='no-preference')
        photos=[]
        for color in ('red','blue'):
            stream=io.BytesIO()
            Image.new('RGB',(18,23),color).save(stream,'PNG')
            photos.append('data:image/png;base64,'+base64.b64encode(stream.getvalue()).decode())
        assert q.evaluate("""imgs=>{
          const get=(h,id)=>h.shadowRoot.querySelector('[data-slot='+id+']').firstElementChild;
          actor.evento('Folhear');
          const node=get(host,'foto'),matrix=node.closest('#animal>g').getAttribute('transform');
          for(const img of imgs)if(!actor.slot('foto',img)||node.getAttribute('href')!==img)return false;
          const before=node.closest('#animal>g').getAttribute('transform');
          return matrix===before && !actor.slot('foto','https://invalid.test/') && !actor.slot('foto','data:image/png;base64,AA==')
            && !get(other,'foto').getAttribute('href') && actor.slot('foto',null) && !node.getAttribute('href')
            && actor.slot('placar','<svg>') && get(host,'placar').textContent==='<svg>'
            && !get(host,'placar').children.length && actor.slot('placar',null)
            && get(host,'placar').textContent==='9/10' && !actor.slot('x','x');
        }""",photos)
        assert q.evaluate("""()=>{
          actor.repouso();
          return !actor.acompanhar('#missing')&&actor.acompanhar('#dest',{
            arm:'Braço direito',hand:'Mão direita',reach:97,anchor:[.5,.5]});
        }""")
        q.wait_for_timeout(520)
        def check_target():
            assert q.evaluate("""()=>{
              const r=dest.getBoundingClientRect(),m=actor.ponto('Mão direita');
              return actor.alvo()==='ok'&&Math.hypot(m.x-r.left-10,m.y-r.top-10)<.1;
            }"""),q.evaluate("[actor.alvo(),actor.ponto('Mão direita')]")
        check_target()
        q.evaluate("host.style.transform='scale(.95)';dest.style.left='404px';window.scrollTo(0,80)")
        q.wait_for_timeout(500)
        check_target()
        q.evaluate("dest.style.left='900px'")
        q.wait_for_function("actor.alvo()==='fora-do-alcance'",timeout=2000)
        assert q.evaluate("""()=>{
          const m=actor.ponto('Mão direita'),a=actor.ponto('Braço direito');
          return Math.hypot(m.x-a.x,m.y-a.y)<=97*.95+.05;
        }""")
        q.evaluate("dest.remove()")
        q.wait_for_function("actor.alvo()==='ausente'",timeout=1500)
        if library:
            assert q.evaluate("""()=>{
              // Reorder two independent layers. Slot ids travel with the layer.
              const p=structuredClone(project);
              [p.layers[2],p.layers[4]]=[p.layers[4],p.layers[2]];
              const el=document.createElement('div');
              document.body.append(el);
              const a=MotorMascotes.montar(el,p);
              const ok=a.slot('placar','4/5')&&el.shadowRoot.querySelector('#part4 text').textContent==='4/5';
              a.destruir();el.remove();return ok;
            }""")
            q.evaluate("""()=>{
              const p=structuredClone(project);
              p.clips=[p.clips[0]];p.loop=true;p.speed=2;
              window.passes=[];
              p.clips[0].duration=.4;
              window.looping=MotorMascotes.montar(other,p);
              looping.assinar('marcador',e=>passes.push(e.marcador));
              looping.assinar('conclusao',()=>{passes.push('fim');if(passes.length===8)looping.destruir()});
              looping.reproduzir()
            }""")
            q.wait_for_function("passes.length>=8",timeout=2400)
            assert q.evaluate('passes')==['Preparar','Flash','Mostrar','fim']*2
        q.evaluate("actor.evento('Selfie');actor.destruir();second.destruir();actor.destruir()")
        q.wait_for_timeout(100)
        n=q.evaluate('cycles')
        q.wait_for_timeout(600)
        assert q.evaluate("cycles") == n
        assert q.evaluate("!host.shadowRoot.firstChild&&!actor.estado().rodando")
        assert not errors,errors
        print('Biblioteca' if library else 'Componente', 'OK')
        q.close()
    q=browser.new_page()
    q.set_content((ROOT/'estudio.html').read_text())
    old,new=q.evaluate("""async p=>{
      validateProject(p);projects.push(p);switchTo(projects.length-1);stop();frozen=true;
      return [await exportSVG({compact:false}),await exportSVG()];
    }""",p)
    assert len(new)<len(old)
    def snapshots(data):
        page=browser.new_page(viewport={'width':640,'height':430})
        page.set_content('<style>body{margin:0}*{animation-play-state:paused!important}</style>'+data)
        page.evaluate('async()=>{await Promise.all(document.getAnimations().map(a=>a.ready))}')
        result=[]
        for t in (0,.46*1.4,1.4,2.2,3,4.2):
            page.evaluate("""async t=>{
                for(const a of document.getAnimations())a.currentTime=t*1000;
                await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
            }""",t)
            result.append(page.screenshot(omit_background=True))
        page.close()
        return result
    assert snapshots(old)==snapshots(new)
    print('SVG, contatos e emenda OK',len(old),len(new))
    browser.close()
