// Exportação autônoma. Cada instância usa uma raiz isolada para os IDs do SVG.
window.MascoteExportado=(()=>{
  /*__MOTOR__*/
  const instances=new WeakMap();
  function montar(host){
    if(!(host instanceof HTMLElement))throw Error('Informe um elemento HTML.');
    instances.get(host)?.destruir();
    const root=host.shadowRoot||host.attachShadow({mode:'open'});
    const button=document.createElement('button');
    button.type='button';
    button.style.cssText='display:block;background:none;padding:0;border:0;cursor:pointer;width:100%;height:100%;aspect-ratio:640/430';
    root.append(button);
    const api=runPlayer(structuredClone(data),art,button);
    button.querySelector('svg').style.cssText='display:block;width:100%;height:100%';
    const instance=Object.freeze({...api,destruir(){
      if(instances.get(host)===instance){instances.delete(host);api.destruir()}
    }});
    instances.set(host,instance);
    return instance;
  }
  return Object.freeze({montar});
})();
