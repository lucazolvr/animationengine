"""Monta a demonstração offline com a arte original já embutida."""
from pathlib import Path

base = Path(__file__).resolve().parent
def read(name):
    return (base / name).read_text(encoding='utf-8')

lume = read('../dist/lume.html')
start = lume.index('<svg class="ld-avatar"')
end = lume.index('</svg>',start)+6
page = read('modelo.html').replace('{{lume}}',lume[start:end])
page = page.replace('{{pipa}}',read('../estudio/pipa.svg').replace('<svg ', '<svg class="art" ',1))
for key,file in [('cenas','cenas.js'),('controle','controle.js'),('estilo','estilo.css')]:
    page = page.replace('{{'+key+'}}',read(file))
(base.parent/'contexto.html').write_text(page,encoding='utf-8')
