"""Revisão visual da renderização, inclusive entre as poses de controle."""
import base64
import io
import math
from PIL import Image, ImageChops, ImageDraw


def sample(page, index, t):
    data = page.evaluate('([i,t])=>sample(t,i)', [index, t])
    return Image.open(io.BytesIO(base64.b64decode(data))).convert('RGBA')


def difference(a, b):
    # Composite over a neutral surface so invisible RGB does not count.
    def composite(im):
        bg = Image.new('RGB', im.size, '#eeedf7')
        bg.paste(im, mask=im.getchannel('A'))
        return bg
    bands = ImageChops.difference(composite(a), composite(b)).split()
    delta = ImageChops.lighter(ImageChops.lighter(*bands[:2]), bands[2])
    return sum(delta.histogram()[13:])


def analyze(page, project, out, fps):
    shots = project['clips']
    rows, warnings, signatures = [], [], {}
    previous = first = None
    for i, shot in enumerate(shots):
        name = shot['name']
        n = math.ceil(shot['duration'] * fps / project['speed'])
        edges, empty, signature = [], [], []
        row = dict(cena=name, intervalos=n, quadros=n+1, bordas=edges, vazios=empty)
        peak = (-1, 0)
        last = None
        for k in range(n+1):
            frame = sample(page, i, k/n)
            if k == 0:
                start = frame
                if i == 0:
                    first = frame
                else:
                    rows[-1]['emenda_px'] = difference(previous, frame)
            else:
                delta = difference(last, frame)
                if delta > peak[0]:
                    peak = delta, k
            box = frame.getchannel('A').point(lambda a: 255 if a > 12 else 0).getbbox()
            if not box:
                empty.append(k)
            elif min(box[:2]) == 0 or box[2] == frame.width or box[3] == frame.height:
                edges.append(k)
            last = frame
        previous = last
        row['retorno_px'] = difference(start, last)
        row['maior_mudanca'] = dict(pixels=peak[0], quadro=peak[1])
        if edges or empty:
            warnings.append(f'{name} — Quadros na borda {len(edges)}, vazios {len(empty)}. Confira o recorte.')
        if peak[0] == 0:
            warnings.append(f'{name} — Sem variação visível nos quadros medidos.')
        if project['kind']=='custom' and len(project['layers'])==1:
            warnings.append(f'{name} — Arte em uma peça. Confira se o gesto pede articulações.')
        # Compare normalized thumbnails too, so a retimed copy is still flagged.
        for k in range(13):
            thumb = sample(page,i,k/12).resize((64,43))
            signature.append(thumb.tobytes())
        key = tuple(signature)
        if key in signatures:
            warnings.append(f'{name} — Mesmas 13 miniaturas de {signatures[key]}. Confira se as ações diferem.')
        else:
            signatures[key] = name
        times = {peak[1]/n, *(m['t'] for m in shot.get('markers', []))}
        for c in shot.get('pins', [])+shot.get('checks', []):
            times.update([c.get('start',0), c.get('end',1)])
        if edges or empty:
            times.add(min(edges+empty)/n)
        # Bound sheet size even if every control has a marker.
        cuts = sorted(times)
        row['instantes'] = cuts
        for j in range(0,len(cuts),8):
            points = cuts[j:j+8]
            sheet = Image.new('RGB',(5*192,len(points)*154),'#eeedf7')
            draw = ImageDraw.Draw(sheet)
            for r,t in enumerate(points):
                for col in range(5):
                    u = min(1,max(0,t+(col-2)/n))
                    im = sample(page,i,u)
                    im.thumbnail((192,129))
                    x,y = col*192,r*154
                    sheet.paste(im,(x,y+20),im)
                    draw.text((x+7,y+4),f'{u:.4f}   {u*n:.1f} / {n}',fill='#5633cf' if col==2 else '#383348')
            sheet.save(out/f'detalhes-{i+1:02}-{j//8+1:02}.jpg',quality=92)
        rows.append(row)
    if project['loop']:
        rows[-1]['emenda_px'] = difference(previous,first)
    return dict(fps=fps, total=sum(r['quadros'] for r in rows), cenas=rows, avisos=warnings)
