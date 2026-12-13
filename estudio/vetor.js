// Only copy a small, inert SVG vocabulary. Project files go through this same parser.
function readVector(text){
  if(typeof text!=='string'||text.length>3e6||/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('SVG inválido');
  const source=new DOMParser().parseFromString(text,'image/svg+xml').documentElement;
  if(source.localName!=='svg'||source.querySelector('parsererror,script,foreignObject,image,style'))throw Error('SVG inválido');
  const tags=new Set('svg g defs path rect circle ellipse polygon polyline line use clipPath mask linearGradient radialGradient stop'.split(' '));
  const fields=new Set(('id href transform fill fill-rule fill-opacity stroke stroke-opacity opacity stroke-linecap stroke-linejoin stroke-width stroke-dasharray stroke-dashoffset stroke-miterlimit '+
    'd x y width height x1 x2 y1 y2 cx cy fx fy r rx ry offset gradientUnits gradientTransform spreadMethod points clip-rule mask maskUnits maskContentUnits clip-path clipPathUnits stop-color stop-opacity').split(' '));
  const ns='http://www.w3.org/2000/svg';
  const viewBox=source.getAttribute('viewBox')?.trim().split(/[ ,\s]+/).map(Number)||
    [0,0,parseFloat(source.getAttribute('width')),parseFloat(source.getAttribute('height'))];
  if(viewBox.length!==4||!viewBox.every(Number.isFinite)||viewBox[2]<=0||viewBox[3]<=0)throw Error('viewBox');
  const ids=new Map();
  let count=0;
  function safeId(key){if(!ids.has(key))ids.set(key,'vector-'+ids.size);return ids.get(key)}
  function copy(src,root=false) {
    if(!tags.has(src.localName))return null;
    if(++count>3500)throw Error('SVG grande');
    const node=document.createElementNS(ns,root?'g':src.localName);
    for(const a of [...src.attributes]){
      const k=a.localName;
      if(!fields.has(k))continue;
      let value=a.value.trim();
      if(k==='id')value=safeId(value);
      else if(k==='href'){
        if(!value.startsWith('#'))continue;
        value='#'+safeId(value.slice(1));
      }else if(/^url\(#[^()\s]+\)$/.test(value))value='url(#'+safeId(value.slice(5,-1))+')';
      else if(/[():;\\]/.test(value)&&!(/^(?:rotate|translate|scale|matrix|skew[XY])\s*\([-0-9.eE,+\s]+\)(?:[\s,]*(?:rotate|translate|scale|matrix|skew[XY])\s*\([-0-9.eE,+\s]+\))*$/.test(value)||/^rgba?\([0-9.,%\s]+\)$/.test(value)))continue;
      node.setAttribute(k,value);
    }
    if(!root)for(const child of src.children){const next=copy(child);if(next)node.append(next)}
    return node;
  }
  const common=copy(source,true),defs=[],pieces=[];
  const scale=320/Math.max(viewBox[2],viewBox[3]);
  const fit=translate(320,215)+' scale('+scale+')'+translate(-viewBox[0]-viewBox[2]/2,-viewBox[1]-viewBox[3]/2);
  for(const child of source.children){
    const c=copy(child);if(!c)continue;
    if(['defs','linearGradient','radialGradient','mask','clipPath'].includes(child.localName)){defs.push(c);continue}
    const group=document.createElementNS(ns,'g');
    group.setAttribute('transform',fit);
    const style=common.cloneNode(false);style.removeAttribute('id');style.append(c);group.append(style);
    const name=(child.getAttribute('aria-label')||child.getAttribute('id')||'Parte '+(pieces.length+1)).slice(0,55);
    pieces.push({name,node:group});
  }
  if(pieces.length>capacity.layers||!pieces.length)throw Error('Grupos inválidos');
  return {defs,pieces};
}
