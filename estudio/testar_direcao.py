"""Execute fora da árvore do projeto usando somente o pacote portátil."""
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from playwright.sync_api import sync_playwright


def run(*args):
    return subprocess.check_output([sys.executable, *args], cwd=tmp, text=True)


repo = Path(__file__).resolve().parents[1]
source = repo/'.agents/skills/animar-mascote'
with TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder = Path(tmp)
    package = folder/'skill.zip'
    run(source/'scripts/empacotar.py', package)
    with ZipFile(package) as f:
        f.extractall(folder)
    skill = folder/'animar-mascote'
    cli = skill/'scripts/animar.py'
    brief = skill/'assets/direcao.json'
    assert (skill/'references/direcao.md').is_file()
    inspection = json.loads(run(cli, brief, '--inspect'))
    assert inspection['layers'][3]['parent']=='part0'
    output = folder/'saida'
    run(cli, brief, '--out', output, '--fps', '60', '--review-motion')
    report = json.loads((output/'movimento.json').read_text())
    assert report['total']==145 and not report['avisos']
    assert report['cenas'][0]['retorno_px']==0
    assert (output/'detalhes-01-01.jpg').exists()
    project = json.loads((output/'projeto.json').read_text())
    resume = output/'retomada.json'
    assert json.loads(resume.read_text())['direction']==json.loads(brief.read_text())['direction']
    assert 'pétalas claras' not in (output/'componente.js').read_text()
    run(cli, resume, '--out', folder/'retomado')
    assert json.loads((folder/'retomado/projeto.json').read_text())==project
    clip = project['clips'][0]
    assert clip['motion']=={'body':'off','fx':'off'} and 'animal' not in clip['tracks']
    assert len(clip['markers'])==4
    # A short excursion between the seven normal poses must still be reported.
    scene = dict(event='Saída', duration=1, authored=True,
                 tracks={'animal':[{'t':0},{'t':.03},{'t':.06,'x':270},
                                   {'t':.10},{'t':1}]})
    problem = folder/'corte.json'
    problem.write_text(json.dumps(dict(source='pingo',speed=2,loop=True,
                                       scenes=[scene,dict(scene,event='Cópia')])))
    run(cli, problem, '--out', folder/'teste','--fps','60','--review-motion')
    report = json.loads((folder/'teste/movimento.json').read_text())
    assert report['total']==62 and report['cenas'][0]['bordas']
    assert any('miniaturas' in s for s in report['avisos'])
    print('Pacote isolado, cena manual, emenda, recorte transitório e cópia OK')
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    errors=[]
    demo=(skill/'assets/interacao.html').read_text()
    demo=demo.replace('<script src="componente.js">','<script>'+(output/'componente.js').read_text())
    for width,mode in [(1280,'no-preference'),(320,'reduce')]:
        page=browser.new_page(viewport={'width':width,'height':740}, reduced_motion=mode)
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.set_content(demo)
        assert not errors,errors
        page.locator('#regar').click()
        page.locator('#regar').click()
        page.wait_for_function('registrou',timeout=4000)
        assert page.evaluate("""()=>{
            cancelAnimationFrame(frame);
            if(pingo.pose('ausente',.5)||pingo.pose('Primeira rega',2)||pingo.ponto('???'))return false;
            planta.style.transform='translateX(-6px) scale(.85) rotate(6deg)';
            mostrar(.6);
            const flor=planta.shadowRoot.querySelector('#part3');
            const expected=new DOMPoint(320,149).matrixTransform(flor.getScreenCTM());
            const p=pingo.ponto('Flor');
            const v=pingo.ponto('part3',320,149,'palco');
            const back=new DOMPoint(v.x,v.y).matrixTransform(flor.ownerSVGElement.getScreenCTM());
            return Math.hypot(p.x-expected.x,p.y-expected.y)<.01 &&
              Math.hypot(p.x-back.x,p.y-back.y)<.01 && pingo.estado().pausado;
        }""")
        page.evaluate('pingo.continuar()')
        page.wait_for_function('pingo.estado().tempo>1.5')
        assert page.evaluate("""()=>{
          const outro=MascoteExportado.montar(planta);
          outro.pose('Primeira rega',.3);
          const ok=!pingo.ponto('Flor')&&!!outro.ponto('Flor');
          outro.destruir();
          return ok&&!planta.shadowRoot.firstChild;
        }""")
        page.close()
    browser.close()
    assert not errors,errors
    print('Componente, clique duplo, posição em tela e palco, redução de movimento e desmontagem OK')
