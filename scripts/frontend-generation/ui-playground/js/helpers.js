(() => {
  "use strict";
  const icons={
    search:'<circle cx="7" cy="7" r="4.3"/><path d="m10.5 10.5 3.2 3.2"/>',
    star:'<path d="m8 1.6 1.9 4 4.4.6-3.1 3.1.7 4.4L8 11.6l-3.9 2.1.8-4.4-3.2-3.1 4.4-.6Z"/>',
    compare:'<rect x="2" y="3" width="12" height="10" rx="1"/><path d="M8 3v10"/>',
    reset:'<path d="M3 7a5 5 0 1 1 1 4.4M3 3.5V7h3.5"/>',
    chevron:'<path d="m6 4 4 4-4 4"/>', down:'<path d="m4 6 4 4 4-4"/>',
    dots:'<circle cx="3" cy="8" r=".7"/><circle cx="8" cy="8" r=".7"/><circle cx="13" cy="8" r=".7"/>',
    route:'<path d="M3 12c0-5 9 2 9-5M9 5l3-2 2 3"/><circle cx="3" cy="12" r="1.1"/>',
    layers:'<path d="m8 2 6 3.5L8 9 2 5.5 8 2Zm-6 7L8 12.5 14 9M2 12l6 3 6-3"/>',
    copy:'<rect x="5" y="5" width="8" height="9" rx="1"/><path d="M10 5V2H2v9h3"/>',
    download:'<path d="M8 2v8m-3-3 3 3 3-3M3 11v3h10v-3"/>',
    close:'<path d="m4 4 8 8m0-8-8 8"/>',
    check:'<path d="m3.3 8 3 3 6.4-6.4"/>',
    warn:'<path d="M8 2 1.5 13h13L8 2Zm0 4v3m0 1.7v.6"/>',
    info:'<circle cx="8" cy="8" r="6"/><path d="M8 7v4m0-6v.4"/>',
    scan:'<path d="M6 2H2v4m8-4h4v4M2 10v4h4m8-4v4h-4M2 8h12"/>',
    pause:'<path d="M5 3v10m6-10v10"/>',
    plus:'<path d="M3 8h10M8 3v10"/>', minus:'<path d="M3 8h10"/>',
    swap:'<path d="M2 5h11m-3-3 3 3-3 3m4 3H3m3-3-3 3 3 3"/>',
    bin:'<path d="M3 4h10M6 4V2h4v2M4 4l1 10h6l1-10M7 7v4m2-4v4"/>',
    cube:'<path d="m8 2 5 3v6l-5 3-5-3V5Zm-5 3 5 3 5-3M8 8v6"/>',
    signal:'<path d="M3 13V9m5 4V6m5 7V3"/>',
  };
  const x=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const n=value=>new Intl.NumberFormat("ru-RU",{maximumFractionDigits:2}).format(value);
  const icon=name=>`<svg class="icon" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">${icons[name]??icons.info}</svg>`;
  const button=(label,attrs="",cls="control")=>`<button type="button" class="${cls}" ${attrs}>${label}</button>`;
  const field=(label,child)=>`<label class="field"><span>${x(label)}</span>${child}</label>`;
  const select=(name,options,current,attrs="")=>`<select name="${x(name)}" ${attrs}>${options.map(([id,label])=>`<option value="${x(id)}" ${id===current?"selected":""}>${x(label)}</option>`).join("")}</select>`;
  const picture=(object,cls="")=>object.asset?`<img class="object-picture ${cls}" src="${x(object.asset)}" alt="">`:`<span class="object-code ${cls}">${x(object.code)}</span>`;
  const empty=(title,text="",symbol="info")=>`<div class="empty-state">${icon(symbol)}<strong>${x(title)}</strong>${text?`<p>${x(text)}</p>`:""}</div>`;
  function download(name,body,type="text/plain;charset=utf-8"){
    const url=URL.createObjectURL(new Blob([body],{type}));
    const anchor=document.createElement("a");
    anchor.href=url;anchor.download=name;anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  globalThis.Lab={x,n,icon,button,field,select,picture,empty,download,renderers:{}};
})();
