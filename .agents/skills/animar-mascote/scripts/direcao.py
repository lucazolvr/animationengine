"""Visual evidence belongs to the author. Metrics flag pairs for inspection only."""
import base64
import io
import json
from PIL import Image, ImageDraw, ImageChops


def decode(data):
    return Image.open(io.BytesIO(base64.b64decode(data))).convert('RGBA')


def place(sheet, image, left, top, size):
    ratio = min(size[0]/image.width, size[1]/image.height)
    frame = image.resize((max(1, round(image.width*ratio)), max(1, round(image.height*ratio))),
                         Image.Resampling.LANCZOS)
    pos = (left+(size[0]-frame.width)//2, top+(size[1]-frame.height)//2)
    sheet.paste(frame, pos, frame)


def identity(current, approved, out, size):
    # Keep the entire stage so a shifted body cannot pass by re-centering.
    if not isinstance(size, list) or len(size)!=2 or not all(type(n)==int and 1<=n<=2048 for n in size):
        raise ValueError('direction.size deve informar largura e altura de uso em pixels.')
    width,height = max(640,size[0]), 350+size[1]
    sheet = Image.new('RGB', (width*2, height*2))
    draw = ImageDraw.Draw(sheet)
    for row,(bg,fg) in enumerate([('#f5f4fc','#26243b'),('#1d1c2e','#ffffff')]):
        y = row*height
        draw.rectangle((0,y,width*2,y+height-1),fill=bg)
        for col,(label,im) in enumerate([('Referência aprovada',approved),('Pose neutra',current)]):
            x = col*width
            draw.text((x+22,y+12),label,fill=fg)
            if im is None:
                draw.text((x+22,y+48),'Sem referência. Selecione uma imagem com --approved.',fill=fg)
                continue
            place(sheet, im, x, y+36, (width,298))
            place(sheet, im, x+(width-size[0])//2, y+334, size)
    sheet.save(out/'identidade.png')


def distance(a, b):
    return sum(ImageChops.difference(x,y).convert('L').resize((1,1),Image.Resampling.BOX)
               .getpixel((0,0)) for x,y in zip(a,b))/len(a)


def inspect_direction(page, project, out, brief, approved, fps):
    neutral = decode(page.evaluate('neutral()'))
    neutral.save(out/'neutra.png')
    ref = None
    if approved:
        with Image.open(approved) as im:
            if im.format not in ('PNG','JPEG','WEBP'):
                raise ValueError('Referência deve ser PNG, JPEG ou WebP.')
            ref = im.convert('RGBA')
    notes = brief.get('direction') or {}
    size = notes.get('size', [140,80]) if isinstance(notes,dict) else [140,80]
    identity(neutral, ref, out, size)
    specs = notes.get('events', {}) if isinstance(notes, dict) else {}
    report = {'referencia_fornecida':ref is not None, 'eventos':[], 'pares_para_revisar':[],
              'revisao_visual':['Conferir a identidade e o contraste nos dois fundos.',
                                'Verificar aproximação, apoio e soltura com a anatomia aprovada.',
                                'Decidir se as ações sinalizadas são diferentes no contexto do produto.']}
    signatures = []
    for i, clip in enumerate(project['clips']):
        def frame(t, plain=False):
            return decode(page.evaluate('a=>sample(...a)',[t, i, plain]))
        name = clip['name']
        meta = specs.get(name, {})
        row = {'evento':name, 'produto':{k:meta.get(k) for k in ('gatilho','espera','resultado','interrupcao')},
               'contatos':[]}
        report['eventos'].append(row)
        links = clip.get('pins', []) + clip.get('checks', [])
        intervals = sorted({(r.get('start',0),r.get('end',1)) for r in links})
        if not intervals:
            intervals = [(m['t'],m['t']) for m in clip.get('markers', [])]
        for j,(start,end) in enumerate(intervals):
            step = 3*project['speed']/(fps*clip['duration'])
            times = [max(0,start-step),start,(start+end)/2,end,min(1,end+step)]
            filename = f'contato-{i+1:03}-{j+1:02}.jpg'
            sheet = Image.new('RGB', (1150,195), '#eeedf7')
            for k,(label,t) in enumerate(zip(('Aproximação','Início','Contato','Fim','Soltura'),times)):
                ImageDraw.Draw(sheet).text((230*k+8,6),f'{label}  {t:.3f}',fill='#333049')
                place(sheet,frame(t),k*230,25,(230,168))
            sheet.save(out/filename,quality=93)
            row['contatos'].append({'arquivo':filename,'instantes':times,
                'antes_disponivel':start>0,'depois_disponivel':end<1})
        signature = []
        for k in range(13):
            im = frame(k/12,True).resize((64,43), Image.Resampling.LANCZOS)
            bg = Image.new('RGB',im.size,'#eceaf3')
            bg.paste(im,mask=im.getchannel('A'))
            signature.append(bg)
        for other,prior in signatures:
            delta = distance(prior,signature)
            if delta<=1.5:
                report['pares_para_revisar'].append(dict(cenas=[other,name],diferenca_sem_efeitos=round(delta,3)))
        signatures.append((name,signature))
    (out/'direcao.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
