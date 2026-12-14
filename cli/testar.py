"""Exercita o pacote npx com um projeto temporário. A primeira execução usa a rede."""
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
import tarfile

root = Path(__file__).resolve().parents[1]
npm, npx = shutil.which('npm'), shutil.which('npx')
if not npm or not npx:
    raise SystemExit('Instale Node.js com npm e npx.')

with TemporaryDirectory(prefix='teste npx ') as tmp:
    cwd = Path(tmp)
    subprocess.run([npm, 'pack', '--pack-destination', cwd, '--silent'], cwd=root, check=True)
    package, = cwd.glob('*.tgz')
    with tarfile.open(package) as archive:
        members = archive.getnames()
        assert 'package/estudio.html' in members
        assert 'package/.agents/skills/animar-mascote/SKILL.md' in members
        for item in ['references/direcao.md','scripts/movimento.py','assets/direcao.json',
                     'assets/componente.js','assets/interacao.html','assets/alvo.html',
                     'assets/objetos.json','assets/acessorios.json','assets/galeria.html',
                     'scripts/direcao.py','scripts/lote.py','scripts/acessorios.py']:
            assert 'package/.agents/skills/animar-mascote/'+item in members
        assert all('/.venv/' not in m and '/.qa/' not in m for m in members)
    args = [npx, '--yes', './'+package.name, '--project']
    dest = cwd/'.agents/skills/animar-mascote'
    subprocess.run(args, cwd=cwd, check=True)
    marker = dest/'.instalado.json'
    stamp = marker.stat().st_mtime_ns
    subprocess.run(args, cwd=cwd, check=True)
    assert stamp == marker.stat().st_mtime_ns
    py = dest/'.venv'/('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
    subprocess.run([py, 'scripts/animar.py', 'assets/exemplo.json', '--out', cwd/'saida',
                    '--media', 'mp4', 'webm', '--fps', '12'], cwd=dest, check=True)
    for name in ['filme.mp4', 'filme.webm', 'componente.js', 'player.html', 'animacao.svg', 'projeto.json']:
        assert (cwd/'saida'/name).stat().st_size > 0
    guide = dest/'SKILL.md'
    guide.write_text('Alteração local', encoding='utf8')
    assert subprocess.run(args, cwd=cwd).returncode != 0
    assert guide.read_text(encoding='utf8') == 'Alteração local'
    print('Pacote, reinstalação, exportação e preservação de alterações OK')
