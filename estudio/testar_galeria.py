"""Exercita os projetos montados em SVG, a galeria, as exportações e o editor offline."""
import os,json
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET
from playwright.sync_api import sync_playwright

base=Path(__file__).resolve().parents[1]
with sync_playwright() as w, TemporaryDirectory() as tmp:
    b=w.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    errors=[]
    def page(html,reduced=False):
        p=b.new_page(reduced_motion='reduce' if reduced else 'no-preference')
        p.on('pageerror',lambda e:errors.append(e.stack))
        p.on('console',lambda m:errors.append(m.text[:160]) if m.type=='error' else None)
        p.set_default_timeout(5000)
        p.set_content(html)
        return p
    gallery=(base/'galeria.html').read_text(encoding='utf-8')
    p=page(gallery)
    assert not errors, errors
    p.click('#toggle')
    assert p.evaluate('players.every(c=>c.api.estado().pausado)')
    for width in (320,360,375,390,397,410,672,740,741,750,810,961,996,1090,1131,1150,1211,1366):
        p.set_viewport_size({'width':width,'height':800})
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        wrapped=p.evaluate('players.filter(c=>c.buttons.firstElementChild.offsetTop!==c.buttons.lastElementChild.offsetTop).map(c=>c.id)')
        assert not wrapped,(width,wrapped)
    p.select_option('#speed','2')
    p.click('#restart')
    assert p.evaluate('players.every(c=>c.api.estado().rodando)')
    p.click('#repeat')
    p.wait_for_function('done')
    p.click('#toggle')
    assert p.evaluate('!done && players.every(c=>c.api.estado().rodando)')
    expected={'lume':'Lume','pipa':'Pipa','pingo':'Pingo'}
    assert p.evaluate('MotorMascotes.galeria().map(row=>row[0])')==list(expected)
    assert p.locator('article h2').all_text_contents()==list(expected.values())
    for key,name in expected.items():
        card=p.locator('article.'+key)
        assert card.locator('.links a').get_attribute('href')=='estudio.html#'+key
        assert card.locator('.actions button').count()==3
        for i in range(3):
            card.locator('.actions button').nth(i).click()
            assert p.evaluate("""([key,i])=>{
                const c=players.find(p=>p.id===key);
                return c.api.estado().gesto===c.project.events[i].action
            }""",[key,i])
        with p.expect_download() as item:
            card.locator('.links button').click()
        path=Path(tmp)/(key+'.json')
        item.value.save_as(path)
        data=json.loads(path.read_text(encoding='utf-8'))
        assert data['name']==name and data['tap']==2 and data['speed']==2
    assert not errors,errors
    print('Galeria, 18 larguras, nove eventos e projetos JSON OK')
    p.close()
    p=page(gallery,True)
    assert p.evaluate('players.every(c=>!c.api.estado().rodando)')
    assert not p.locator('#toggle').is_visible()
    p.close()
    editor=(base/'estudio.html').read_text(encoding='utf-8')
    p=page(editor)
    assert sorted(p.locator('#actor option').all_text_contents())==sorted(expected.values())
    for key,name in expected.items():
        p.set_input_files('#loadProject',Path(tmp)/(key+'.json'))
        p.wait_for_function("n=>project.name===n&&project.tap===2&&project.speed===2",arg=name)
        svg=p.evaluate('exportSVG()')
        ET.fromstring(svg)
        assert '@keyframes' in svg and '<script' not in svg
        q=page(p.evaluate('playerHTML()'))
        assert q.evaluate("mascote.evento(mascote.eventos()[1])")
        q.wait_for_function("mascote.estado().tempo>.03")
        q.close()
    p.close()
    p=page((base/'contexto.html').read_text(encoding='utf-8'))
    assert sorted(p.locator('.meta strong').all_text_contents())==sorted(expected.values())
    for mode in ['pending','success','issue']:
        p.click('.modes [data-mode="'+mode+'"]')
        assert p.locator('article[data-mode="'+mode+'"]').count()==3
        for key,name in expected.items():
            p.select_option('#source',key)
            p.click('#fill')
            assert p.locator('[name=name]').input_value()==name
            assert p.locator('[name=message]').input_value()==p.locator('#'+key+' h3').text_content()
    assert not errors,errors
    print('Movimento reduzido, importação, SVG, HTML e planejador dos três mascotes OK')
    b.close()
