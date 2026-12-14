"""Append editable, namespaced artwork to a validated layered SVG."""
import json
import math
import re
import xml.etree.ElementTree as ET
from pathlib import Path


def attach(project, items):
    if not items:
        return
    if not project.get('vector'):
        raise ValueError('Acessórios exigem um SVG em camadas.')
    library = json.loads((Path(__file__).parents[1]/'assets/acessorios.json').read_text(encoding='utf8'))
    svg = ET.fromstring(project['vector'])
    ns = 'http://www.w3.org/2000/svg'
    ET.register_namespace('', ns)
    if 'viewBox' in svg.attrib:
        x, y, w, h = map(float, re.split('[,\\s]+', svg.get('viewBox').strip()))
    else:
        x = y = 0
        w, h = (float(svg.get(a).removesuffix('px')) for a in ('width', 'height'))
    scale = max(w,h)/320
    catalog = project.setdefault('accessories', {})
    names = {layer['name'] for layer in project['layers']}
    for entry in items:
        key = entry['kind']
        spec = library['items'][key]
        name = entry.get('id', key)
        if not re.fullmatch(r'[a-zA-Z][a-zA-Z0-9_-]{0,35}', name) or name in catalog:
            raise ValueError(f'Acessório repetido ou inválido: {name}')
        zoom, angle = entry.get('scale', 1), entry.get('angle', 0)
        if not 0 < zoom <= 8 or not math.isfinite(angle):
            raise ValueError('Escala ou ângulo inválido.')
        sx = -zoom if entry.get('mirror') else zoom
        a = math.radians(angle)
        c, s = math.cos(a), math.sin(a)
        def delta(pt):
            u,v = pt
            return sx*u*c-zoom*v*s, sx*u*s+zoom*v*c
        ox,oy = entry.get('at', [320,215])
        if 'align' in entry:
            dx,dy = delta(spec['grips'][entry['align']])
            ox -= dx
            oy -= dy
        def stage(pt):
            u,v = delta(pt)
            return [ox+u,oy+v]
        base = 'part'+str(len(project['layers']))
        tr = (f'translate({x+w/2+(ox-320)*scale} {y+h/2+(oy-215)*scale}) '
              f'rotate({angle}) scale({sx*scale} {zoom*scale})')
        catalog[name] = dict(kind=key, layer=base, scale=zoom, angle=angle,
                             grips={k:stage(v) for k,v in spec['grips'].items()})
        for part in spec['parts']:
            label = name+'.'+part['name']
            if label in names:
                raise ValueError('Camada já existente: '+label)
            names.add(label)
            # No SVG id is needed. The engine owns part IDs and all references.
            group = ET.fromstring(f'<g xmlns="{ns}">'+part['svg']+'</g>')
            group.set('aria-label', label)
            group.set('transform', tr)
            svg.append(group)
            px,py = stage(part['pivot'])
            layer = dict(name=label, px=px, py=py, hidden=False)
            if part['name']=='base':
                layer['hidden'] = bool(entry.get('hidden', False))
            else:
                layer['parent'] = base
            project['layers'].append(layer)
    project['vector'] = ET.tostring(svg, encoding='unicode')
