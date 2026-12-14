"""Exercise offline exports through the same CLI installed from the package."""
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
SKILL=ROOT/'.agents/skills/animar-mascote'


def read(path):
    return json.loads(path.read_text(encoding='utf8'))


with TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder=Path(tmp)
    subprocess.run([sys.executable,SKILL/'scripts/empacotar.py',folder/'portable.zip'],check=True)
    with ZipFile(folder/'portable.zip') as archive:
        archive.extractall(folder)
    cli=folder/'animar-mascote/scripts/animar.py'
    def render(brief,name,*args,fail=False):
        dest=folder/name
        result=subprocess.run([sys.executable,cli,brief,'--out',dest,'--fps','12',*args],
                              capture_output=True,text=True,cwd=folder)
        assert (result.returncode!=0)==fail,result.stderr
        return dest
    def scene(name,duration,x,fx):
        return dict(event=name,group='Gestos',authored=True,duration=duration,
                    tracks={'Bola':[{'t':0},{'t':.23,'x':x},{'t':1}]},
                    motion=dict(fx=fx),markers=[{'name':'Contato','t':.23}])
    (folder/'bola.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">'
        '<circle aria-label="Bola" cx="160" cy="160" r="28" fill="#4547dc"/></svg>',encoding='utf8')
    data=dict(source='bola.svg',shadow=False,scenes=[scene('Ação',1,250,'off'),
              scene('Acao',.6,250,'hearts'),scene('Perto',.7,10,'off')])
    source=folder/'ficha.json'
    source.write_text(json.dumps(data),encoding='utf8')
    out=render(source,'recorte','--gallery','--size','256x256','--fit','cover',
               '--strict-frame','--media','webp','--scenes','Ação','Perto',fail=True)
    cut,safe=read(out/'manifesto.json')['cenas']
    assert cut['falhas'] and not cut['arquivos'] and not safe['falhas']
    assert any(a['lado']=='direita' and 0<a['instante']<1 and a['quadro']>0
               for a in cut['enquadramento']['alertas'])
    assert safe['id']=='003-perto'
    baseline=folder/'ok.png'
    Image.new('RGBA',(128,100),'#5a84d4').save(baseline)
    out=render(source,'final','--gallery','--fit','content','--size','256x256','--margin','10',
               '--strict-frame','--approved',baseline,'--media','svg','webp','mp4')
    rows=read(out/'manifesto.json')['cenas']
    assert [r['id'] for r in rows]==['001-acao','002-acao','003-perto']
    assert read(out/'direcao.json')['pares_para_revisar'][0]['cenas']==['Ação','Acao']
    assert (out/'identidade.png').exists() and (out/'contato-001-01.jpg').exists()
    for item in rows:
        assert not item['enquadramento']['alertas'] and not item['falhas']
        files=item['arquivos']
        assert set(files)=={'svg','mp4','webp'}
        root=ET.parse(out/files['svg']).getroot()
        assert list(map(float,root.get('viewBox').split()))==item['enquadramento']['viewBox']
        assert root.get('height')==root.get('width')=='256'
        ms=0
        with Image.open(out/files['webp']) as im:
            for i in range(im.n_frames):
                im.seek(i);im.load();ms+=im.info['duration']
                assert im.mode=='RGBA' and im.size==(256,256)
                x,y,r,b=im.getchannel('A').getbbox()
                assert min(x,y,256-r,256-b)>=9
        assert abs(ms/1000-item['duracao'])<=.045
        duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=duration',
            '-of','csv=p=0',out/files['mp4']]))
        assert abs(duration-ms/1000)<.002
    print('Recorte transitório, seleção, duração, transparência e revisão OK')
    obj=render(folder/'animar-mascote/assets/objetos.json','objetos','--review-direction')
    resumed=render(obj/'retomada.json','retomada')
    assert read(obj/'projeto.json')==read(resumed/'projeto.json')
    assert read(obj/'retomada.json')['direction']==read(resumed/'retomada.json')['direction']
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    q=browser.new_page(viewport={'width':360,'height':740},reduced_motion='reduce',offline=True)
    errors=[]
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.set_default_timeout(3500)
    q.goto((out/'galeria.html').as_uri())
    assert q.locator('#actor svg').count()==1 and q.locator('#items button').count()==3
    assert q.evaluate('document.documentElement.scrollWidth<=innerWidth')
    q.fill('#search','perto')
    q.locator('#items button').click()
    assert q.locator('#name').inner_text()=='Perto'
    assert q.locator('#play').inner_text()=='Reproduzir'
    assert q.locator('#downloads a').count()==3
    q.select_option('#background','escuro')
    q.locator('#seek').press('Home')
    q.select_option('#speed','0.5')
    q.click('#play');q.wait_for_timeout(210);q.click('#play')
    t=q.locator('#seek').input_value()
    q.wait_for_timeout(150)
    assert 0<int(t)<10000 and q.locator('#seek').input_value()==t
    q.set_viewport_size({'width':1280,'height':800})
    q.select_option('#speed','2');q.select_option('#mode','all')
    q.click('#next');q.click('#play')
    q.wait_for_function("document.getElementById('name').textContent==='Perto'&&document.getElementById('seek').value==='10000'")
    assert not errors,errors
    print('Pacote portátil, retomada, galeria offline, grupos, teclado e reprodução OK')
    browser.close()
