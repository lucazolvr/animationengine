#!/usr/bin/env python3
"""Renderizador local da skill animar-mascote. Python 3.10+."""
import argparse
import base64
import io
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parents[1]
DEFAULT = HERE / 'assets' / 'estudio.html'
if not DEFAULT.exists():
    DEFAULT = HERE.parents[2] / 'estudio.html'


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(',', ':'))


def read(path):
    return Path(path).read_text(encoding='utf-8-sig')


def create(page, brief, base):
    """Resolve relative inputs without sending the assets to a remote service."""
    source = brief['source']
    if source in ('lume', 'pipa', 'pingo'):
        original = page.evaluate('name=>clone(projects.find(p=>p.name.toLowerCase()===name))', source)
    elif isinstance(source, list) or source.lower().endswith(('.png','.webp','.jpg','.jpeg')):
        files = source if isinstance(source,list) else [source]
        if not 1 <= len(files) <= 10:
            raise ValueError('Use de uma a dez imagens alinhadas.')
        layers = []
        for name in files:
            with Image.open(base / name) as im:
                if im.format not in ('PNG','JPEG','WEBP'):
                    raise ValueError('Formato de camada inválido.')
                if layers and im.size != size:
                    raise ValueError('As dimensões das camadas devem ser iguais.')
                size = im.size
            layers.append([Path(name).stem,base64.b64encode((base / name).read_bytes()).decode()])
        original=page.evaluate("""async input=>{
          const parts=[];
          for(const [name,data] of input){
            const blob=new Blob([Uint8Array.from(atob(data),v=>v.charCodeAt(0))]);
            parts.push({name,...await imageSource(blob)});
          }
          return newProject('custom','Mascote','Projeto em camadas',parts);
        }""", layers)
    elif source.lower().endswith('.json'):
        original = json.loads(read(base / source))
    elif source.lower().endswith('.svg'):
        original = page.evaluate('''svg=>{
          const parts=readVector(svg).pieces;
          const p=newProject('custom','Mascote','Projeto em camadas',
            parts.map(el=>({name:el.name,hidden:false,px:320,py:215})));
          p.vector=svg;
          const host=document.createElement('div');document.body.append(host);
          const rig=engine(host,p,'',true);
          p.layers.forEach((l,i)=>{
            const b=rig.svg.querySelector('#part'+i).getBBox();
            if(b.width&&b.height){l.px=number(b.x+b.width/2);l.py=number(b.y+b.height/2)}
          });
          host.remove();return p;
        }''', read(base / source))
    else:
        raise ValueError('Use lume, pipa, pingo, um JSON do Estúdio, SVG em camadas ou imagens alinhadas.')
    return page.evaluate(r'''([p,b])=>{
      validateProject(p);
      if(b.name)p.name=b.name;
      if(b.context)p.role=b.context;
      const resolve=key=>{
        if(/^part(0|[1-9]\d*)$/.test(key)&&p.layers[+key.slice(4)])return key;
        const ids=p.layers.flatMap((l,i)=>l.name===key?['part'+i]:[]);
        if(ids.length!==1)throw Error('Camada inexistente ou ambígua: '+key);
        return ids[0];
      };
      if(b.connected!==undefined)p.connected=b.connected.map(resolve);
      if(b.hands!==undefined)p.hands=b.hands.map(h=>({...h,wrist:resolve(h.wrist),
        digits:h.digits.map(group=>group.map(resolve))}));
      if(b.autoRig){
        const norm=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
        const pick=pattern=>{
          const ids=p.layers.flatMap((l,i)=>pattern.test(norm(l.name))?['part'+i]:[]);
          return ids.length===1?ids[0]:null;
        };
        const body=pick(/^(corpo|tronco|body|torso|frasco)$/),head=pick(/^(cabeca|rosto|head|face)$/);
        // Link only an unambiguous side. Explicit endpoint rigs control the
        // parent themselves to keep the wrist independent of the arm.
        const jointRole=name=>{
          const words=norm(name).split(/[\s._-]+/);
          const match=re=>words.some(w=>re.test(w));
          const left=match(/^(e|l|esq|esquerd[oa]|left)$/);
          const right=match(/^(d|r|dir|direit[oa]|right)$/);
          if(left===right||words.length!==2)return null;
          const role=Object.entries({
            arm:/^(braco|arm)$/,fore:/^(antebraco|forearm)$/,hand:/^(mao|hand|luva|glove)$/,
            leg:/^(perna|leg)$/,shin:/^(canela|shin)$/,foot:/^(pe|foot|sapato|shoe|tenis)$/
          }).find(([,re])=>match(re))?.[0];
          return role?{role,left}:null;
        };
        const joints=p.layers.map(l=>jointRole(l.name));
        const ends=new Set(Object.values(b.rig||{}).flatMap(l=>l.span?[resolve(l.span.to)]:[]));
        p.layers.forEach(l=>{if(l.span)ends.add(l.span.to)});
        const limbParent=i=>{
          const j=joints[i];
          if(!j||ends.has('part'+i))return null;
          for(const role of ({hand:['fore','arm'],fore:['arm'],foot:['shin','leg'],shin:['leg']})[j.role]||[]){
            const ids=joints.flatMap((x,k)=>x?.role===role&&x.left===j.left?['part'+k]:[]);
            if(ids.length)return ids.length===1?ids[0]:null;
          }
          return ['arm','leg'].includes(j.role)?body:null;
        };
        p.gaze ||= pick(/^(pupilas|pupils)$/)||pick(/^(olhos|eyes)$/)||'';
        p.mouth ||= pick(/^(boca|mouth)$/)||'';
        p.layers.forEach((l,i)=>{
          if(l.parent)return;
          const k='part'+i;
          const parent=limbParent(i);
          if(parent)l.parent=parent;
          else if(head===k&&body)l.parent=body;
          else if(k===p.gaze||k===p.mouth||/^(oculos|glasses|hair|cabelo|bone|hat|nariz|nose)$/.test(norm(l.name)))
            l.parent=head||body||'';
          else if(body&&/^(braco|perna|asa|arm|leg|wing)\b/.test(norm(l.name)))l.parent=body;
        });
      }
      for(const [name,settings] of Object.entries(b.rig||{})){
        const l=p.layers[+resolve(name).slice(4)];
        if('span' in settings){
          if(settings.span===null)delete l.span;
          else l.span={...settings.span,to:resolve(settings.span.to)};
        }
        if('parent' in settings)l.parent=settings.parent?resolve(settings.parent):'';
        for(const k of ['px','py','hidden','spring','basis'])if(k in settings)l[k]=settings[k];
      }
      for(const slot of ['gaze','mouth','follow'])if(slot in b)p[slot]=b[slot]?resolve(b[slot]):'';
      for(const k of ['speed','loop','tap','startIdle','shadow','ground'])if(k in b)p[k]=b[k];
      if(b.scenes){
        if(!Array.isArray(b.scenes)||!b.scenes.length)throw Error('Defina pelo menos uma cena.');
        const available=[...gestures[p.kind].map(clipFrom),...p.custom];
        p.clips=[];p.events=[];p.tap=b.tap??-1;delete p.machine;delete p.live;
        for(const scene of b.scenes){
          const plan={context:p.role,personality:b.personality,skills:b.skills,objects:b.objects,...scene};
          if(plan.target&&plan.target!=='animal')plan.target=resolve(plan.target);
          if(plan.prop)plan.prop=resolve(plan.prop);
          let c;
          if(scene.authored!==undefined&&typeof scene.authored!=='boolean')
            throw Error('authored precisa ser booleano.');
          if(scene.authored&&(scene.action||scene.template||scene.movement||scene.prop||
            !Object.keys(scene.tracks||{}).length))
            throw Error('Use authored com tracks explícitas, sem action, template, movement ou prop.');
          if(scene.action){
            if(scene.pins||scene.checks)throw Error('Configure contatos na coreografia original.');
            const src=available.find(v=>v.action===scene.action);
            if(!src)throw Error('Gesto inexistente: '+scene.action);
            c=clone(src);
            for(const k of ['mood','look','duration','motion'])if(k in scene)c[k]=scene[k];
          }else{
            if(scene.authored){
              // Use only the artist's channels. A template otherwise adds gaze,
              // movement, effects and an unrelated action marker at 32%.
              let n=1;
              while(p.custom.some(item=>item.action==='auto-'+n))n++;
              c={name:scene.event,action:'auto-'+n,duration:scene.duration??2.4,
                mood:scene.mood??'free',look:scene.look??'front',pivots:{},tracks:{},markers:[],
                motion:{body:'off',fx:'off',...scene.motion}};
            }else c=compose(p,plan);
            for(const [layer,points] of Object.entries(scene.tracks||{})){
              const key=layer==='animal'||(p.kind!=='custom'&&Object.hasOwn(axes[p.kind],layer))
                ?layer:resolve(layer);
              c.tracks[key]=points.map(pt=>({...basePose(),...pt}));
            }
            for(const k of ['pins','checks'])if(k in scene){
              c[k]=scene[k].map(r=>({...r,part:resolve(r.part),...('target' in r?{target:resolve(r.target)}:{}),
                ...('grip' in r?{grip:{...r.grip,front:resolve(r.grip.front),back:resolve(r.grip.back)}}:{})}));
            }
            if(scene.markers)c.markers=scene.markers;
            p.custom.push(clone(c));
          }
          if(!scene.event||p.events.some(e=>e.name===scene.event))throw Error('Evento ausente ou duplicado.');
          c.name=scene.event;
          const event={name:scene.event,action:c.action};
          if(scene.action)event.settings=Object.fromEntries(['duration','mood','look','motion'].filter(k=>k in scene).map(k=>[k,scene[k]]));
          p.clips.push(c);p.events.push(event);
        }
      }
      if(b.machine)p.machine=b.machine;
      validateProject(p);
      return p;
    }''', [original, brief])


def contact_report(browser, page, editor, project, fps, errors):
    """Keep each shot's decoded SVG images out of the next shot and export."""
    clips = project['clips']
    raster = project.get('connected') or any(
        c.get('grip') for shot in clips for k in ('pins', 'checks') for c in shot.get(k, []))
    if not raster or sum(c['duration'] for c in clips)*fps/project['speed'] <= 480:
        return page.evaluate('fps=>reviewContacts(project,fps)', fps)
    report = {'fps': fps, 'amostras': 0, 'falhas': 0, 'cenas': []}
    for shot in clips:
        check = browser.new_page()
        try:
            check.route('**/*', lambda route: route.abort())
            check.on('pageerror', lambda e: errors.append(str(e)))
            check.set_content(editor)
            # Use the original time base and include the exact contact boundaries.
            single = dict(project, clips=[shot], custom=[])
            result = check.evaluate('([p,f])=>reviewContacts(p,f)', [single, fps])
            for key in ('amostras', 'falhas'):
                report[key] += result[key]
            for key in ('cenas', 'silhueta', 'pegadas'):
                if key in result:
                    report.setdefault(key, []).extend(result[key])
        finally:
            check.close()
    return report


def renderer(page, project, width, height):
    page.evaluate('''([p,w,h])=>{
      validateProject(p);projects.push(p);switchTo(projects.length-1);stop();frozen=true;
      const draw=engine(document.createElement('div'),p,artFor(p),true);
      const canvas=document.createElement('canvas');
      canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');
      draw.svg.setAttribute('width',w);draw.svg.setAttribute('height',h);
      window.sample=async(sec,index)=>{
        const {shot,t}=index===undefined?shotAt(sec):{shot:p.clips[index],t:sec};
        draw.render(shot,t,0,true);
        const img=new Image();
        img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(draw.svg));
        await img.decode();
        ctx.clearRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);
        return canvas.toDataURL().split(',')[1];
      };
    }''', [project, width, height])


def review(page, project, out):
    # One row per scene, including anticipation and recovery.
    shots = project['clips']
    frames = [0, .14, .32, .50, .68, .86, 1]
    changes = []
    for i, shot in enumerate(shots):
        if i % 10 == 0:
            sheet = Image.new('RGB', (7 * 194, 162 * min(10, len(shots)-i)), '#f3f2fc')
        y = (i % 10) * 162
        ImageDraw.Draw(sheet).text((10, y+4), f"{i+1:02}   {shot['name']}   {shot['duration']} s", fill='#282337')
        unique = set()
        edges = []
        for j, t in enumerate(frames):
            png = page.evaluate('([t,i])=>sample(t,i)', [t,i])
            unique.add(png)
            im = Image.open(io.BytesIO(base64.b64decode(png))).convert('RGBA')
            box = im.getchannel('A').point(lambda alpha: 255 if alpha>12 else 0).getbbox()
            if box and (min(box[:2]) == 0 or box[2] == im.width or box[3] == im.height):
                edges.append(t)
            im.thumbnail((192, 130))
            sheet.paste(im, (j*194, y+24), im)
        changes.append(dict(cena=shot['name'], poses_distintas=len(unique), bordas=edges))
        if i % 10 == 9 or i == len(shots)-1:
            sheet.save(out / f'poses-{1+i//10:02}.jpg', quality=92)
    return changes


def movie(page, p, path, types, fps, w, h):
    """Render once. Lottie uses embedded PNGs to retain gradients, masks and texture."""
    secs = sum(c['duration'] for c in p['clips']) / p['speed']
    count = max(1, round(secs*fps))
    writers = []
    animation = dict(v='5.12.2', fr=fps, ip=0, op=count, w=w, h=h, nm=p['name'], ddd=0, assets=[], layers=[])
    try:
        for fmt in types & {'webm', 'mp4'}:
            opts = ['-c:v','libvpx-vp9','-b:v','0','-crf','26','-auto-alt-ref','0',
                    '-pix_fmt','yuva420p','-speed','4'] if fmt == 'webm' else [
                    '-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart']
            local = Path(sys.executable).with_name('ffmpeg.exe' if os.name == 'nt' else 'ffmpeg')
            cmd = [str(local) if local.is_file() else 'ffmpeg','-loglevel','error','-y','-f','rawvideo','-pixel_format',
                   'rgba' if fmt == 'webm' else 'rgb24','-video_size',f'{w}x{h}',
                   '-framerate',str(fps),'-i','-','-threads','4',*opts,str(path/f'filme.{fmt}')]
            writers.append((fmt, subprocess.Popen(cmd, stdin=subprocess.PIPE)))
        for i in range(count):
            data = page.evaluate('t=>sample(t)',i*secs*p['speed']/count)
            if writers:
                frame = Image.open(io.BytesIO(base64.b64decode(data))).convert('RGBA')
            for fmt, proc in writers:
                if fmt == 'mp4':
                    rgb = Image.new('RGB',frame.size,'#f3f2fc')
                    rgb.paste(frame, mask=frame)
                    proc.stdin.write(rgb.tobytes())
                else:
                    proc.stdin.write(frame.tobytes())
            if 'lottie' in types:
                ref = 'image_' + str(i)
                animation['assets'].append(dict(id=ref, w=w, h=h, u='', p='data:image/png;base64,'+data, e=1))
                ks = {k:dict(a=0,k=v) for k,v in dict(o=100,r=0,p=[0,0,0],a=[0,0,0],s=[100,100,100]).items()}
                animation['layers'].append(dict(ddd=0,ind=i+1,ty=2,nm=ref,refId=ref,sr=1,ks=ks,ao=0,ip=i,op=i+1,st=0,bm=0))
    finally:
        for _, proc in writers:
            proc.stdin.close()
        results = [proc.wait() for _,proc in writers]
    if any(results):
        raise RuntimeError('FFmpeg não completou a codificação.')
    if 'lottie' in types:
        (path/'lottie.json').write_text(dump(animation),encoding='utf8')


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('brief', type=Path, help='Ficha JSON com source, rig e scenes')
    args.add_argument('--out',type=Path)
    args.add_argument('--studio',type=Path,default=DEFAULT)
    args.add_argument('--fps',type=int,default=30,choices=[12,24,25,30,60])
    args.add_argument('--scale',type=int,default=1,choices=[1,2,3])
    args.add_argument('--media',nargs='+',choices=['mp4','webm','lottie'],default=[])
    args.add_argument('--review-motion',action='store_true',
                      help='Revisar todos os quadros, emendas e marcadores em movimento.json')
    args.add_argument('--strict-contacts',action='store_true',help='Falhar se um vínculo ou contato declarado estiver fora da tolerância')
    args.add_argument('--inspect',action='store_true',help='Listar as camadas, movimentos e ações disponíveis')
    args.add_argument('--force',action='store_true',help='Autorizar sobrescrita dos arquivos de mesmo nome')
    opt = args.parse_args()
    brief = json.loads(read(opt.brief))
    if not isinstance(brief.get('source'), (str,list)):
        args.error('Informe source na ficha.')
    if not opt.inspect and not opt.out:
        args.error('Informe --out para gerar os arquivos.')
    if opt.inspect:
        brief = {k:v for k,v in brief.items() if k in ('source','autoRig','rig','gaze','mouth','follow')}
    if not opt.studio.is_file():
        args.error('Informe o estudio.html confiável do pacote com --studio.')
    editor = read(opt.studio)
    out = opt.out
    width,height = 640*opt.scale,430*opt.scale
    with sync_playwright() as w:
        browser = w.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
        page = browser.new_page()
        page.route('**/*',lambda route:route.abort())
        errors = []
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content(editor)
        project = create(page,brief,opt.brief.parent)
        if opt.inspect:
            print(dump({'layers':project['layers'], 'gaze':project.get('gaze'),
                'mouth':project.get('mouth'), 'follow':project.get('follow'),
                'axes':page.evaluate('k=>axes[k]||{}',project['kind']),
                'actions':page.evaluate(
                'p=>[...gestures[p.kind].map(clipFrom),...p.custom].map(s=>[s.action,s.name])',project),
                'movements':page.evaluate('Object.keys(recipes)'),'templates':page.evaluate('library.map(r=>r[0])')}))
            return
        if out.exists() and any(out.iterdir()) and not opt.force:
            args.error('Escolha outra pasta de saída ou use --force.')
        out.mkdir(exist_ok=True,parents=True)
        renderer(page,project,width,height)
        contacts = contact_report(browser, page, editor, project, opt.fps, errors)
        (out/'contatos.json').write_text(dump(contacts),encoding='utf8')
        if opt.strict_contacts and (not contacts['amostras'] or contacts['falhas']):
            raise RuntimeError('Contatos ausentes ou fora da tolerância. Consulte contatos.json.')
        encoded = dump(project)
        (out/'projeto.json').write_text(encoded,encoding='utf8')
        # Reload the actual finished timeline without recomposing suggestions.
        # The optional private notes travel with the project, never in the player.
        resume = {'source':'projeto.json','direction':brief.get('direction', {})}
        (out/'retomada.json').write_text(json.dumps(resume,ensure_ascii=False,indent=2),encoding='utf8')
        (out/'player.html').write_text(page.evaluate('playerHTML()'),encoding='utf8')
        # The same renderer as the player, restricted to the current project's art.
        script = page.evaluate(r"""()=> $('motor').textContent+'\n'+runPlayer.toString()+
            '\nconst data='+encode(project)+',art='+encode(artFor(project))+';'""")
        wrapper = read(HERE/'assets/componente.js')
        (out/'componente.js').write_text(wrapper.replace('/*__MOTOR__*/',script),encoding='utf8')
        init = 'switchTo(Number.isInteger(initial)?initial:1);'
        if init not in editor:
            raise RuntimeError('Versão do Estúdio incompatível.')
        start = 'projects.push('+encoded.replace('<',r'\u003c')+');switchTo(projects.length-1);'
        standalone = editor.replace(init,start)
        footer = '<div class="foot"><span>Selecione uma cena'
        if footer in standalone:
            a = standalone.index(footer)
            b = standalone.index('</div>',a)
            standalone = standalone[:a]+'<div class="foot">Salve seu trabalho em Exportar.'+standalone[b:]
        (out/'estudio.html').write_text(standalone,encoding='utf8')
        if page.evaluate('duration()/project.speed<=180'):
            (out/'animacao.svg').write_text(page.evaluate('exportSVG()'),encoding='utf8')
        else:
            print('SVG omitido por exceder 180 segundos.',file=sys.stderr)
        report=review(page,project,out)
        (out/'revisao.json').write_text(dump(report),encoding='utf8')
        if opt.review_motion:
            from movimento import analyze
            motion = analyze(page,project,out,opt.fps)
            (out/'movimento.json').write_text(dump(motion),encoding='utf8')
            for warning in motion['avisos']:
                print(warning,file=sys.stderr)
        if opt.media:
            movie(page,project,out,set(opt.media),opt.fps,width,height)
        if errors:
            raise RuntimeError(errors)
        print(dump(report))
        browser.close()


if __name__ == '__main__':
    main()
