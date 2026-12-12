// Use a separate shadow root for each instance to keep local SVG references isolated.
const mounted=new WeakMap();
const templates={
  lume:()=>newProject('lume','Lume','Assistente do salão'),
  pipa:()=>newProject('fox','Pipa','Raposinha dos correios'),
  pingo:()=>clone(pingoData)
};
// The catalog lists only the three bundled projects. Imported projects are independent.
function galeria(){
  const colors={lume:'#cd658b',pipa:'#f37a38',pingo:'#4aa75b'};
  return Object.keys(templates).map(id=>{
    const p=templates[id]();
    return [id,p.name,['Original'],[colors[id]],p.role.split(' · ')[0]];
  });
}
function criar(nome){
  if(!Object.hasOwn(templates,nome))throw Error('Escolha lume, pipa ou pingo.');
  const project=templates[nome]();
  project.startIdle=true;
  project.tap=project.kind==='custom'?0:1;
  return project;
}
function montar(host,input='lume'){
  if(!(host instanceof HTMLElement))throw Error('Informe o elemento que receberá o mascote.');
  const project=typeof input==='string'?criar(input):clone(input);
  validateProject(project);
  const old=mounted.get(host);
  if(old)old.destruir();
  const shell=host.shadowRoot||host.attachShadow({mode:'open'});
  const stage=document.createElement('button');
  stage.type='button';
  stage.setAttribute('aria-label',project.name);
  stage.style.cssText='display:block;width:100%;height:100%;aspect-ratio:640/430;background:none;border:none;padding:0;cursor:pointer;touch-action:manipulation';
  shell.append(stage);
  const api=runPlayer(project,artwork[project.kind]||'',stage);
  const svg=stage.querySelector('svg');
  svg.style.cssText='display:block;width:100%;height:100%';
  const output=Object.freeze({...api,destruir(){
    if(mounted.get(host)===output){api.destruir();mounted.delete(host)}
  }});
  mounted.set(host,output);
  return output;
}
window.MotorMascotes=Object.freeze({
  criar,montar,galeria,sugerir:suggest,compor:compose,trilha:movementTrack,
  movimentos:()=>Object.keys(recipes),
  validar(p){validateProject(clone(p));return true}
});
