"""Instalador do pacote npx. A instalação fica restrita ao usuário ou ao projeto."""
from pathlib import Path
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
NAME = 'animar-mascote'
SOURCE = ROOT / '.agents' / 'skills' / NAME
DEST = (Path.cwd() if '--project' in sys.argv else Path.home()) / '.agents' / 'skills' / NAME
PYTHON = Path('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
ENV = DEST / '.venv'
PY = ENV / PYTHON
MARKER = DEST / '.instalado.json'


def run(*args):
    subprocess.run(args, check=True)


def fingerprint(folder):
    return {p.relative_to(folder).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in folder.rglob('*') if p.is_file()
            and not {'.venv', '__pycache__', MARKER.name}.intersection(p.relative_to(folder).parts)}


def supports_video(binary):
    result = subprocess.run([binary, '-hide_banner', '-encoders'], capture_output=True,
                            text=True, errors='replace')
    return not result.returncode and all(codec in result.stdout for codec in ['libx264 ', 'libvpx-vp9 '])


def test():
    print('Testando o Pingo com três cenas…', flush=True)
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / 'pingo'
        run(PY, DEST/'scripts/animar.py', DEST/'assets/exemplo.json', '--out', out)
        for name in ['player.html', 'estudio.html', 'animacao.svg', 'projeto.json', 'poses-01.jpg']:
            if not (out/name).stat().st_size:
                raise RuntimeError(f'Arquivo vazio no teste de instalação — {name}')


def setup():
    if DEST.is_symlink() or DEST.exists():
        if DEST.is_symlink() or not MARKER.is_file():
            raise RuntimeError(f'A pasta {DEST} já existe. Preserve a cópia atual e escolha outro destino.')
        saved = json.loads(MARKER.read_text(encoding='utf8'))
        if saved['files'] != fingerprint(DEST) or saved['source'] != source_hash():
            raise RuntimeError(f'A versão ou os arquivos mudaram. Mova {DEST} para backup antes de instalar.')
        print('A mesma versão já está instalada. Verificando…')
        test()
        return
    DEST.parent.mkdir(parents=True, exist_ok=True)
    DEST.mkdir()
    try:
        # Instalar diretamente no caminho definitivo mantém os caminhos absolutos da venv.
        print('Preparando ambiente Python isolado…', flush=True)
        run(sys.executable, '-I', '-m', 'venv', ENV)
        shutil.copytree(SOURCE, DEST, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns('__pycache__', '*.pyc', '.venv'))
        shutil.copyfile(ROOT/'estudio.html', DEST/'assets/estudio.html')
        (DEST/'.gitignore').write_text('.venv/\n__pycache__/\n.instalado.json\n', encoding='utf8')
        pip = [PY, '-m', 'pip', '--disable-pip-version-check', 'install', '--only-binary=:all:', '--timeout', '60']
        run(*pip, '-r', DEST/'requirements.txt')
        if not os.getenv('CHROMIUM') and not shutil.which('chromium'):
            print('Instalando o Chromium do Playwright…', flush=True)
            run(PY, '-m', 'playwright', 'install', 'chromium', '--only-shell')
        enc = shutil.which('ffmpeg')
        if not enc or not supports_video(enc):
            run(*pip, 'imageio-ffmpeg>=0.6,<1')
            binary = subprocess.check_output(
                [PY, '-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'],
                text=True).strip()
            if not supports_video(binary):
                raise RuntimeError('É preciso um FFmpeg com libx264 e libvpx-vp9.')
            shutil.copy2(binary, PY.with_name('ffmpeg.exe' if os.name == 'nt' else 'ffmpeg'))
        guide = DEST/'SKILL.md'
        content = guide.read_text(encoding='utf8')
        cmd = '.venv/Scripts/python.exe' if os.name == 'nt' else './.venv/bin/python'
        guide.write_text(content.replace('python scripts/', cmd+' scripts/').replace(
            '## 1. Entenda o pedido', 'Instalação via npx. Execute os scripts a partir desta pasta com `'+cmd+'`. As dependências já estão instaladas.\n\n## 1. Entenda o pedido'), encoding='utf8')
        test()
        MARKER.write_text(json.dumps({'files': fingerprint(DEST), 'source': source_hash()}), encoding='utf8')
    except BaseException:
        shutil.rmtree(DEST)
        raise


def source_hash():
    return {'skill': fingerprint(SOURCE), 'studio': hashlib.sha256((ROOT/'estudio.html').read_bytes()).hexdigest(),
            'installer': hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}


if __name__ == '__main__':
    try:
        setup()
    except (OSError, RuntimeError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(f'Instalação interrompida. {error}')
    print(f'Skill verificada em {DEST}\nAbra uma nova sessão do Codex e use $animar-mascote.')
