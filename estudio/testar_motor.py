"""Regressão da composição, física, integração sem rede e projetos antigos."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, json
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET
base=Path(__file__).resolve().parents[1]
qa = base / '.qa'
if os.getenv('MOTOR_QA'):
 qa.mkdir(exist_ok=True)
with sync_playwright() as pw,TemporaryDirectory() as temp:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
 errors=[]
 def page(html,width=1340,reduce=False):
  p=b.new_page(viewport={'width':width,'height':880},reduced_motion='reduce' if reduce else 'no-preference')
  p.on('pageerror',lambda e:errors.append(e.stack))
  p.on('console',lambda e:errors.append(e.text[:100]) if e.type=='error' else None)
  p.set_default_timeout(4000)
  p.set_content(html)
  assert not errors,errors
  return p
 def check(p):
  assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
  assert not errors,errors
 html=(base/'estudio.html').read_text(encoding='utf-8')
 demo=(base/'exemplos/controle.html').read_text(encoding='utf-8').replace('<script src="../motor-mascotes.js"></script>','<script>'+(base/'motor-mascotes.js').read_text(encoding='utf-8')+'</script>')
 d=page(demo)
 d.wait_for_timeout(130)
 check(d)
 assert d.locator('.avatar button > svg').count()==3
 d.click('#jump');d.wait_for_timeout(205)
 assert d.evaluate("""elenco.length===3&&Array.from(document.querySelectorAll('.avatar')).every(n=>n.shadowRoot.querySelector('[data-channel=body]').transform.baseVal.consolidate().matrix.f<0)""")
 d.select_option('#mood','thinking')
 d.select_option('#look','right')
 d.click('#hearts');d.wait_for_timeout(235)
 assert d.locator('[data-effect=hearts][opacity="1"]').count()==3
 d.get_by_text('Ver agenda',exact=True).click()
 d.get_by_text('Entregar',exact=True).click()
 d.get_by_text('Florescer',exact=True).click()
 d.wait_for_timeout(1000)
 if os.getenv('MOTOR_QA'):d.screenshot(path=qa/'grupo.jpg',full_page=True)
 for w in [320,390,750,1024,1300]:
  d.set_viewport_size({'width':w,'height':790});check(d)
  if w==390 and os.getenv('MOTOR_QA'):d.screenshot(path=qa/'grupo-mob.jpg',full_page=True)
 d.evaluate("""() => {
   const e=document.querySelector('.avatar');
   const novo=MotorMascotes.montar(e,'lume');
   elenco[0].destruir();
   if(e.shadowRoot.querySelectorAll('svg.ld-avatar').length!==1)throw Error('Reconstrução');
   novo.destruir();elenco.forEach(p=>p.destruir());
 }""")
 assert d.locator('.avatar button > svg').count()==0
 d.close()
 print('Biblioteca e três instâncias OK')
 p=page(html)
 # The height of the supporting point is exactly the parabola, including endpoints.
 diff=p.evaluate("""()=>{
   const plan=motionPlan({action:'confirmed',duration:3,motion:{height:36,air:22}});
   const samples=Array.from({length:23},(_,i)=>sampleMotion(plan,plan.at+i/60));
   return Math.max(...samples.map((s,i)=>Math.abs(s.y+36*4*i/22*(1-i/22))));
 }""")
 assert diff<.0001,diff
 assert p.evaluate("""()=>{
    const e=engine(document.createElement('div'),project,artFor(project));
    const a={action:'confirmed',duration:3,look:'left',mood:'free'};
    const b=engine(document.createElement('div'),project,artFor(project));
    const c={...a};
    for(let i=0;i<=180;i++){
      if(i===99){c.mood='sad';c.look='right';b.pulse('fx','hearts')}
      e.render(a,i/180,1/60);b.render(c,i/180,1/60);
      for(const sel of ['[data-channel=body]','#animal','#book','#brush','#paintCheck']){
        if(e.svg.querySelector(sel).getAttribute('transform')!==b.svg.querySelector(sel).getAttribute('transform'))throw Error(sel);
      }
      if(i===117&&e.svg.querySelector('.pupil').getAttribute('transform')===b.svg.querySelector('.pupil').getAttribute('transform'))return false;
    }
    return true;
 }""")
 print('Parábola e canais independentes OK')
 p.click('#events button:first-child');p.wait_for_timeout(900)
 p.evaluate('preview.age=3.21');p.wait_for_timeout(100)
 assert p.evaluate("preview.shot.action==='schedule' && preview.age<2")
 p.locator('#events button').nth(1).click();p.wait_for_timeout(30)
 assert float(p.locator('#book').get_attribute('opacity'))>.8
 p.locator('#events button').nth(2).click()
 p.evaluate('preview.age=1.51');p.wait_for_timeout(100)
 assert p.locator('#paintCheck').get_attribute('opacity')=='0'
 assert p.locator('#cross').get_attribute('opacity')=='1'
 p.get_by_text('Curioso',exact=True).click()
 p.get_by_text('Acima',exact=True).click()
 p.select_option('#livebody','jump');p.select_option('#livefx','hearts')
 p.click('#mixer summary')
 p.locator('#mixer input').nth(1).evaluate("(e)=>{e.value=29;e.dispatchEvent(new Event('input'))}")
 p.click('#add')
 assert p.evaluate("project.clips.at(-1).motion.air===29 && project.live.motion.fx==='hearts'")
 p.locator('.clip').last.click()
 p.select_option('#clipbody','recoil');p.click('#dialogContent .primary')
 assert p.evaluate("project.clips.at(-1).motion.body==='recoil' && selected.motion.body==='jump'")
 data=p.evaluate("JSON.stringify(project)")
 saved=Path(temp)/'demo.json';saved.write_text(data,encoding='utf-8')
 p.set_input_files('#loadProject',saved);p.wait_for_function('projects.length===4')
 assert p.evaluate("selected.motion.air===29&&selected.motion.fx==='hearts'")
 print('Interrupção, espera e JSON OK')
 for i,n in enumerate(['pipa','lume','pingo']):
  p.select_option('#actor',str(i))
  p.evaluate("stop();frozen=true")
  svg=p.evaluate('exportSVG()')
  ET.fromstring(svg)
  assert '@keyframes' in svg and 'data-effect="shine"' in svg
  assert '<script' not in svg
  if os.getenv('MOTOR_QA'):
   (qa/('example'+str(i)+'.svg')).write_text(svg,encoding='utf8')
  h=p.evaluate("playerHTML()")
  a=page(h)
  assert a.evaluate("""()=>{
    const p=window.mascote;
    if(!p.evento(p.eventos()[1])||!p.humor('thinking')||!p.olhar(-.5,.2))return false;
    if(p.humor('x')||p.efeito('bad')||p.corpo('jump',{air:99}))return false;
    return p.corpo('jump')&&p.efeito('hearts');
  }""")
  a.wait_for_timeout(285)
  assert a.locator('[data-effect=hearts]').get_attribute('opacity')=='1'
  a.evaluate('mascote.pausar()')
  a.wait_for_timeout(50)
  stable=a.locator('button').inner_html()
  a.wait_for_timeout(100)
  assert stable==a.locator('button').inner_html()
  a.evaluate("mascote.continuar();mascote.liberar()")
  a.close()
  check(p)
 print('Exportações HTML e SVG OK')
 r=page(html,375,True)
 r.click('#events button:nth-child(2)')
 r.wait_for_timeout(130)
 assert r.locator('#paintCheck').get_attribute('opacity')=='1'
 assert r.evaluate("player.pulse('body','jump')===false")
 check(r)
 print('Movimento reduzido OK')
 b.close()
