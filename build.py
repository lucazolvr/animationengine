"""Gera dist/lume.html a partir das camadas, do SVG e do JavaScript."""
import base64
from pathlib import Path
import re

root = Path(__file__).resolve().parent
src = root / 'src'
def texture(match):
    pixels = (src / 'art' / match[1]).read_bytes()
    return 'data:image/webp;base64,' + base64.b64encode(pixels).decode('ascii')

svg = re.sub(r'{{art/([\w-]+\.webp)}}', texture, (src/'mascote.svg').read_text(encoding='utf-8'))
html = (src/'pagina.html').read_text(encoding='utf-8').replace('{{mascote.svg}}',svg).replace('{{movimento.js}}',(src/'movimento.js').read_text(encoding='utf-8'))
out = root/'dist'/'lume.html'
out.parent.mkdir(exist_ok=True)
out.write_bytes(html.encode('utf-8'))
print(out)

# A demonstração usa o mesmo SVG do HTML recém-gerado.
import runpy
runpy.run_path(str(root/'contexto'/'montar.py'))

# Editor de gestos e sequências. Funciona também ao abrir o arquivo localmente.
runpy.run_path(str(root/'estudio'/'montar.py'))
