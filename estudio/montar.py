from pathlib import Path
import json
base=Path(__file__).resolve().parent
def load(file):
    return (base/file).read_text(encoding='utf-8')
source=load('../dist/lume.html')
svg=source[source.index('<svg class="ld-avatar"'):]
svg=svg[:svg.index('</svg>')+6].replace('<svg class="ld-avatar"', '<svg width="1254" height="1254" class="ld-avatar"')
lume=load('lume.svg').replace('{{lume}}',svg)
example=json.loads(load('pingo/projeto.json'))
example['vector']=load('pingo/pingo.svg')
# Give the bundled plant a separately mapped mouth while keeping the original
# seven-part SVG usable as a reference for importing a custom character.
import re
mouth=re.search(r'<path d="M161 189[^>]+/>',example['vector']).group(0)
example['vector']=example['vector'].replace(mouth,'').replace('</svg>',f'<g aria-label="Boca">{mouth}</g></svg>')
example['layers'].append(dict(name='Boca',px=320,py=310,hidden=False))
example['role']='Guia de jardinagem · 8 camadas editáveis'
example.update(follow='part1',mouth='part7',ground=341,shadow=True)
pingo=json.dumps(example,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
out=load('modelo.html').replace('{{pingo}}',pingo)
for key, val in [('css',load('estilo.css')), ('fox',load('pipa.svg')), ('lume',lume),('motor',load('rig.js')+'\n'+load('vetor.js')+'\n'+load('interacao.js')+'\n'+load('canais.js')+'\n'+load('motor.js')),('editor',load('contatos.js')+'\n'+load('movimentos.js')+'\n'+load('ferramentas.js')+'\n'+load('painel.js')+'\n'+load('svg-export.js')+'\n'+load('editor.js'))]:
    out=out.replace('{{'+key+'}}',val)
(base.parent/'estudio.html').write_text(out,encoding='utf-8')

# Build a reusable browser library from exactly the same renderer and project schema.
editor=load('editor.js')
def portion(a,b):
    i=editor.index(a)
    return editor[i:editor.index(b,i)]
parts=["(()=>{\n'use strict';",load('rig.js'),load('vetor.js'),load('interacao.js'),load('canais.js'),load('motor.js'),
       portion('const clone=', 'let overrides='),
       portion('const clipFrom=', 'const projects='),
       portion('function runPlayer(', 'const encode='),
       portion('function validateProject(', "$('open').setAttribute"),
       'const pingoData='+pingo+';',
       'const artwork='+json.dumps({'lume':lume,'fox':load('pipa.svg')},ensure_ascii=False)+';',
       load('movimentos.js'),load('biblioteca.js'), '})();']
(base.parent/'motor-mascotes.js').write_text('\n'.join(parts),encoding='utf-8')

gallery=load('galeria.html').replace('{{engine}}',(base.parent/'motor-mascotes.js').read_text(encoding='utf-8'))
(base.parent/'galeria.html').write_text(gallery,encoding='utf-8')
