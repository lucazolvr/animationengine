"""Empacota a skill e o renderizador offline, sem outros arquivos do projeto."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import argparse

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('destino',type=Path)
args = parser.parse_args()
studio = root/'assets/estudio.html'
if not studio.exists():
    studio=root.parents[2]/'estudio.html'
files = [
    'SKILL.md', 'requirements.txt', 'agents/openai.yaml', 'scripts/animar.py',
    'scripts/empacotar.py', 'assets/exemplo.json', 'assets/estados.json', 'assets/articulacoes.json', 'assets/articulacoes.svg',
    'assets/pegada.json', 'assets/pegada.svg', 'references/ficha.md',
    'scripts/movimento.py', 'scripts/lote.py', 'scripts/direcao.py', 'scripts/acessorios.py',
    'assets/galeria.html', 'assets/acessorios.json', 'assets/objetos.json', 'references/direcao.md', 'assets/direcao.json',
    'assets/componente.js', 'assets/interacao.html', 'assets/alvo.html'
]
args.destino.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(args.destino, 'w', ZIP_DEFLATED) as zipout:
    for name in files:
        zipout.write(root/name, 'animar-mascote/'+name)
    zipout.write(studio, 'animar-mascote/assets/estudio.html')
print(args.destino)
