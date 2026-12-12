"""Verifica o HTML montado no Chromium, sem acesso à rede."""
from io import BytesIO
from pathlib import Path
import os
from PIL import Image
from playwright.sync_api import sync_playwright

html = (Path(__file__).resolve().parent/'dist/lume.html').read_text(encoding='utf-8')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    page = browser.new_page(viewport={'width':360,'height':480}, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('https://lume.test/**', lambda route: route.fulfill(body=html, content_type='text/html'))
    page.goto('https://lume.test/')
    for state in ('idle','thinking','working','waiting','blocked','done','curious','surprised','affectionate'):
        button = page.locator('[data-bot-state="'+state+'"]')
        button.click()
        assert button.get_attribute('aria-pressed') == 'true'
        assert page.locator('#lume-demo').get_attribute('data-state') == state
        if state in ('idle','waiting'):
            expected = '1' if state=='idle' else '0'
            page.wait_for_function('v=>document.querySelectorAll(".ld-hero .opened")[1].getAttribute("opacity")===v',arg=expected)
    page.goto('https://lume.test/#mascote')
    assert page.locator('.ld-controls').is_hidden()
    image=Image.open(BytesIO(page.screenshot(omit_background=True))).convert('RGBA')
    assert image.getpixel((2,2))[3]==0 and image.getpixel((180,240))[3]==255
    page.locator('.ld-hero').focus()
    page.keyboard.press('Enter')
    page.wait_for_function('document.querySelector("#lume-demo").dataset.state==="done"')
    assert not errors, errors
    browser.close()
print('OK: nove estados, expressões de pronto e aguardando, transparência e reação por teclado.')
