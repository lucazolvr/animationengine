"""Stable viewports and per-scene exports. Coordinates are in the 640 × 430 rig."""
import base64
import io
import json
import math
import re
import tempfile
import unicodedata
from pathlib import Path
from PIL import Image


def select(clips, names):
    if not names:
        return list(range(len(clips)))
    result = []
    for name in names:
        matches = [i for i, clip in enumerate(clips) if name == clip['name']]
        if not matches and name.isdecimal() and 1 <= int(name) <= len(clips):
            matches = [int(name)-1]
        if len(matches) != 1:
            raise ValueError(f'Cena desconhecida ou ambígua: {name}. Use a posição a partir de 1.')
        if matches[0] not in result:
            result.append(matches[0])
    return result


def slug(index, name):
    text = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()
    text = re.sub('[^a-z0-9]+', '-', text).strip('-')[:64] or 'cena'
    return f'{index+1:03}-{text}'


def viewport(bounds, size, margin, mode):
    x, y, r, b = bounds if mode == 'content' and bounds else (0, 0, 640, 430)
    w, h = size
    scale = (max if mode == 'cover' else min)((w-2*margin)/(r-x), (h-2*margin)/(b-y))
    return [(x+r-w/scale)/2, (y+b-h/scale)/2, w/scale, h/scale]


def inspect_frames(page, project, fps, size, margin, mode, svg):
    # Sample output instants, endpoints, named contacts and the SVG clock.
    # Raster bounds include real alpha (masks, props, strokes and particles).
    all_frames, union = [], None
    for i, shot in enumerate(project['clips']):
        secs = shot['duration']/project['speed']
        n = max(1, round(secs*fps))
        times = {k/n for k in range(n+1)}
        if svg:
            steps = math.ceil(secs*60)
            times.update(k/steps for k in range(steps+1))
        for item in shot.get('pins', []) + shot.get('checks', []):
            times.update((item.get('start', 0), item.get('end', 1)))
        times.update(marker['t'] for marker in shot.get('markers', []))
        for t in sorted(times):
            box = page.evaluate('([t,i])=>sampleBounds(t,i)', [t, i])
            if not box:
                continue
            if union is None:
                union = list(box)
            else:
                union = [f(a,b) for f,a,b in zip((min,min,max,max), union, box)]
            all_frames.append((shot['name'], round(t*n), round(t*secs, 7), box))
    if union is not None:
        # Include one additional sampling pixel for anti-aliased edges.
        union = [a+d for a,d in zip(union, (-1,-1,1,1))]
    view = viewport(union, size, margin, mode)
    x, y, vw, vh = view
    sx, sy = size[0]/vw, size[1]/vh
    issues = []
    for name, k, sec, (l, top, r, b) in all_frames:
        gaps = [(l-x)*sx, (top-y)*sy, (x+vw-r)*sx, (y+vh-b)*sy]
        for side, gap in zip(('esquerda','topo','direita','base'), gaps):
            if gap < margin - 1e-5:
                issues.append(dict(cena=name, quadro=k, instante=sec, lado=side,
                                   tipo='corte' if gap < -1e-5 else 'margem', folga_px=round(gap, 3)))
    return dict(modo=mode, margem=margin, viewBox=view, limites=union,
                amostras=len(all_frames), alertas=issues)


def export(page, p, out, opt, brief, indices, render, movie, assets):
    size = opt.size
    split = opt.split_scenes or opt.gallery
    media = set(opt.media) or {'svg'}
    if not split:
        media.add('svg')
    groups = {s['event']:s.get('group', '') for s in brief.get('scenes', [])}
    rows = []
    shots = [[clip] for clip in p['clips']] if split else [p['clips']]
    for i, clips in enumerate(shots):
        name = clips[0]['name'] if split else p['name']
        prefix = slug(indices[i], name) if split else 'animacao'
        seconds = sum(c['duration'] for c in clips)/p['speed']
        item = dict(id=prefix, evento=name, grupo=groups.get(name, clips[0].get('group','')),
                    duracao=seconds, largura=size[0], altura=size[1],
                    fps=opt.fps if media-{'svg'} else None, arquivos={}, falhas=[])
        rows.append(item)
        project = dict(p, clips=clips)
        try:
            render(page, project, *size)
            report = inspect_frames(page, project, opt.fps, size, opt.margin,
                                    opt.fit, 'svg' in media)
            item['enquadramento'] = report
            page.evaluate('view=>setView(view)', report['viewBox'])
            if opt.gallery:
                thumb = page.evaluate('()=>sample(.52,0)')
                img = Image.open(io.BytesIO(base64.b64decode(thumb)))
                img.thumbnail((168, 116))
                buf = io.BytesIO()
                img.save(buf, 'PNG')
                item['miniatura'] = 'data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()
            if opt.strict_frame and report['alertas']:
                raise ValueError('Conteúdo fora da margem de segurança.')
            if 'svg' in media:
                try:
                    art = page.evaluate('o=>exportSVG(o)', dict(size=size, view=report['viewBox']))
                    target = out/(prefix+'.svg')
                    target.write_text(art, encoding='utf8')
                    item['arquivos']['svg'] = target.name
                except Exception as exc:
                    item['falhas'].append('SVG — '+str(exc))
            if media-{'svg'}:
                # Isolate failed encodes, including when --force reuses a directory.
                with tempfile.TemporaryDirectory(dir=out) as tmp:
                    temp = Path(tmp)
                    movie(page, project, temp, media-{'svg'}, opt.fps, *size)
                    for fmt in sorted(media-{'svg'}):
                        source = 'lottie.json' if fmt=='lottie' else 'filme.'+fmt
                        target = prefix+('.lottie.json' if fmt=='lottie' else '.'+fmt) if split else source
                        (temp/source).replace(out/target)
                        item['arquivos'][fmt] = target
        except Exception as exc:
            item['falhas'].append(str(exc))
    manifest = dict(versao=1, fundo_mp4='#f3f2fc', cenas=rows)
    (out/'manifesto.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf8')
    if opt.gallery:
        # Keep notes and internal error messages out of the shared HTML.
        cards = [{k:v for k,v in item.items() if k not in ('enquadramento','falhas')} |
                 {'view':item.get('enquadramento', {}).get('viewBox')} for item in rows]
        data = json.dumps(cards, ensure_ascii=False).replace('<',r'\u003c')
        script = (out/'componente.js').read_text(encoding='utf8')
        template = (assets/'galeria.html').read_text(encoding='utf8')
        before, after = template.split('/*PLAYER*/')
        template = before+script+after.replace('/*CARDS*/', data)
        (out/'galeria.html').write_text(template, encoding='utf8')
    if any(item['falhas'] for item in rows):
        raise RuntimeError('Lote incompleto. Consulte as falhas por cena em manifesto.json.')
