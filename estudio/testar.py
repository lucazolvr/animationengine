"""Testes de navegação, criação e exportação do estúdio, offline no Chromium."""
from pathlib import Path
import os, json
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from io import BytesIO
from PIL import Image

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    errors=[]
    def page(html, **opts):
        tab=browser.new_page(**opts)
        tab.set_default_timeout(3500)
        tab.on('pageerror',lambda e:errors.append(str(e)))
        tab.on('console',lambda m: errors.append(m.text[:160]) if m.type=='error' else None)
        tab.set_content(html)
        return tab
    html=(root/'estudio.html').read_text(encoding='utf-8')
    p=page(html)
    p.select_option("#actor","0")
    def slider(selector,value):
        p.locator(selector).evaluate("(el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}))}",value)
    def export(label):
        p.click('#export')
        with p.expect_download() as dl:p.get_by_text(label,exact=True).click()
        return dl.value.path().read_text(encoding='utf-8')
    def wait_closed():
        p.wait_for_selector('#modal',state='hidden')
        p.wait_for_timeout(45)
    def check_width():
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),p.viewport_size
    for w in (320,375,390,768,820,1024,1360):
        p.set_viewport_size({'width':w,'height':820})
        check_width()
        p.click('#new')
        assert p.evaluate("modal.scrollWidth<=modal.clientWidth+1"),(w,p.evaluate("[modal.scrollWidth,modal.clientWidth]"))
        p.keyboard.press('Escape');wait_closed()
    print('Layout OK')
    p.get_by_text('Desconfiado',exact=True).click()
    p.get_by_text('Direita',exact=True).click()
    p.get_by_text('Carta devolvida',exact=True).click()
    p.click('#add')
    p.locator('.clip').last.click();p.fill('#duration','3.6')
    p.click('#dialogContent .primary');wait_closed()
    assert p.evaluate('project.clips.at(-1).duration===3.6 && project.clips.at(-1).look==="right"')
    p.locator('.clip').last.click();p.get_by_text('Antes',exact=True).click();wait_closed()
    assert p.evaluate('project.clips.at(-2).action==="return"')
    p.locator('.clip').last.click();p.get_by_text('Excluir',exact=True).click();wait_closed()
    slider('#seek',0)
    p.click('#play');p.wait_for_timeout(200);p.click('#play')
    assert p.evaluate('!playing && elapsed>0')
    p.click('#loop');p.select_option('#speed','1.5')
    p.click('#full');p.keyboard.press('Escape')
    p.evaluate('''()=>{for(const g of gestures.fox)for(let i=0;i<=100;i+=2)player.render(clipFrom(g),i/100,.016)}''')
    print('Sequência OK')
    for kind in ['fox','lume']:
        p.select_option('#actor','0' if kind=='fox' else '1')
        p.locator('#events button').first.click();p.wait_for_timeout(130)
        p.locator('#events button').last.click()
        assert p.evaluate("preview.shot.action===project.events.at(-1).action")
        a=page(export('Baixar animação HTML'))
        a.wait_for_timeout(150)
        assert a.evaluate("window.mascote.eventos().length===3 && window.mascote.reagir(window.mascote.cenas()[1])"),errors
        assert a.evaluate("window.mascote.evento(window.mascote.eventos()[2]) && !window.mascote.evento('inválido')")
        a.wait_for_timeout(200)
        a.evaluate('mascote.pausar()')
        pose=a.locator('#animal').get_attribute('transform')
        a.wait_for_timeout(75)
        assert a.locator('#animal').get_attribute('transform')==pose
        a.evaluate('mascote.continuar()')
        a.click('button')
        img=Image.open(BytesIO(a.screenshot(omit_background=True))).convert('RGBA')
        assert img.getpixel((1,1))[3]==0 and img.getpixel((img.width//2,img.height//2))[3]>0
        a.close()
        p.evaluate('''()=>{stop();frozen=true;for(const g of gestures[project.kind])for(let i=0;i<=100;i+=2)player.render(clipFrom(g),i/100,.016)}''')
    p.select_option('#actor','2')
    p.locator('#events button').nth(1).click()
    assert p.evaluate("preview.shot.action==='bloom'")
    p.click('#changeGesture')
    p.select_option('#part','part3')
    assert p.locator('#keys button').count()>=5
    p.click('#close');wait_closed()
    p.evaluate("()=>{stop();frozen=true;player.render(project.custom[0],.2,0,true)}")
    assert p.locator('#part6').get_attribute('opacity')=='1'
    p.evaluate("()=>player.render(project.custom[1],.5,0,true)")
    assert p.locator('#part6').get_attribute('opacity')=='0'
    print('Eventos, integração, Pingo e transparência OK')
    p.click('#import')
    p.set_input_files('#file',[root/'src/art/bottle.webp',root/'src/art/mouth.webp'])
    p.fill('#person','Camadas');p.fill('#role','Movimentos de teste')
    p.click('#dialogContent .primary');wait_closed()
    assert p.evaluate('project.layers.length===2')
    p.click('.mapping summary');p.select_option('#mapgaze','part1')
    p.click('#new');p.fill('#gestureName','Girar a peça');p.select_option('#part','part1')
    slider('input[aria-label="Giro"]',-32)
    slider('input[aria-label="Opacidade"]',25)
    slider('#at',65)
    box=p.locator('#rig').bounding_box()
    x,y=box['x']+box['width']/2,box['y']+box['height']/2
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+20,y-18,steps=5);p.mouse.up()
    assert p.locator('#keys button').count()==4
    p.click('#test');p.wait_for_timeout(250);p.click('#test')
    p.click('#save');wait_closed()
    assert p.evaluate("project.custom[0].tracks.part1[1].angle===-32 && project.custom[0].tracks.part1[2].x>0")
    p.click('#configure');p.click('#append')
    p.locator('#bindings input').last.fill('Comando')
    p.select_option('#tap','3');p.check('#startIdle')
    p.click('#dialogContent .primary');wait_closed()
    p.locator('#events button').last.click()
    assert p.evaluate('preview.shot.tracks.part1.length===4')
    p.evaluate("()=>{stop();frozen=true;player.render(project.custom[0],.5,0,true)}")
    assert p.locator('#part1').get_attribute('opacity')=='0.25'
    p.evaluate("()=>player.render(project.clips[0],.5,0,true)")
    assert p.locator('#part1').get_attribute('opacity')=='1'
    js=export('Salvar projeto editável')
    f=Path(tmp)/'projeto.json';f.write_text(js,encoding='utf-8')
    p.set_input_files('#loadProject',f)
    p.wait_for_function("()=>projects.length>=4 && project.name==='Camadas' && projects.indexOf(project)===projects.length-1 && $('notice').textContent==='Projeto aberto.'")
    assert p.evaluate('project.custom[0].tracks.part1.length===4')
    a=page(export('Baixar animação HTML'),reduced_motion='reduce')
    a.wait_for_timeout(120)
    assert 'Pronto' in a.locator('button').get_attribute('aria-label')
    a.click('button');a.wait_for_timeout(150)
    assert 'Girar a peça' in a.locator('button').get_attribute('aria-label')
    assert a.evaluate("mascote.evento('Comando')")
    assert not errors,errors[:8]
    print('Camadas, poses, arraste, reabertura e toque OK')
    browser.close()
