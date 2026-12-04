(() => {
  "use strict";
  const localPattern=/^assets\/(ships|objects)\/([a-z0-9-]+\.svg)$/;
  const urlPattern=/^\/assets\/sha256\/[a-f0-9]{64}\/space\/(ships|objects)\/([a-z0-9-]+\.svg)$/;
  let urls=null;
  const failed=new Set();

  function cdnPath(local){
    if(!urls)return null;
    const match=local.match(localPattern);
    if(!match)return null;
    const candidate=urls["/"+match[2]];
    if(typeof candidate!=="string")return null;
    const value=candidate.match(urlPattern);
    return value&&value[1]===match[1]&&value[2]===match[2]&&!failed.has(local)?candidate:null;
  }

  function apply(image){
    const local=image.dataset.localArt;
    const source=cdnPath(local)||local;
    if(image.getAttribute("src")!==source)image.setAttribute("src",source);
  }

  document.addEventListener("error",event=>{
    const image=event.target;
    if(!(image instanceof HTMLImageElement)||!image.dataset.localArt)return;
    const local=image.dataset.localArt;
    if(image.getAttribute("src")!==local){failed.add(local);apply(image);}
  },true);

  function image(local,attributes=""){
    const {x}=Lab;
    return `<img src="${x(cdnPath(local)||local)}" data-local-art="${x(local)}" alt="" ${attributes}>`;
  }

  async function enable(){
    if(!["https:","http:"].includes(location.protocol))return false;
    try{
      const response=await fetch("/cdn/api/v1/asset-map",{
        signal:AbortSignal.timeout(2000),credentials:"omit",redirect:"error",cache:"no-cache"
      });
      if(!response.ok)return false;
      const map=await response.json();
      if(map.schema_version!==1||map.client_contract!=="astra-assets-v1"||!map.urls||typeof map.urls!=="object")return false;
      urls=map.urls;
      failed.clear();
      if(!Object.values(urls).some(value=>typeof value==="string"&&urlPattern.test(value))){urls=null;return false;}
      document.querySelectorAll("img[data-local-art]").forEach(apply);
      return true;
    }catch{return false;}
  }

  function disable(){
    urls=null;
    document.querySelectorAll("img[data-local-art]").forEach(apply);
  }
  globalThis.LabAssets={image,enable,disable};
})();
