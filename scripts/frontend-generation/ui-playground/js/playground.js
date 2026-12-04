(() => {
  "use strict";
  const {x,n,icon,button,field,select,download}=Lab;
  const components=Lab.registry.flatMap(category=>category.items);
  const variants=new Map(components.flatMap(component=>component.variants.map(item=>[item.id,{item,component}])));
  const main=document.querySelector("#workbench"),catalog=document.querySelector("#catalog");
  const groups=document.querySelector("#categories"),query=document.querySelector("#catalog-query");
  const favoriteButton=document.querySelector("#favorites"),catalogButton=document.querySelector("#catalog-toggle");
  const toast=document.querySelector("#toast");
  const storageKey="astra.ui-playground.favorites.v1";
  const expanded=new Set(Lab.registry.map(group=>group.name));
  const initially=variants.get(new URLSearchParams(location.search).get("id"));
  let current=initially?.component??components[0],chosen=initially?.item.key??current.variants[0].key;
  let compare=!initially,shown=new Set(current.variants.slice(0,2).map(item=>item.key)),favoritesOnly=false;
  let config=defaults(current),toastTimer;
  const stars=loadFavorites();
  function defaults(component){return {state:component.renderer==="indicators"?"normal":"ready",count:6,compact:false};}
  function loadFavorites(){
    try{
      const data=JSON.parse(localStorage.getItem(storageKey)??"[]");
      return new Set(Array.isArray(data)?data.filter(id=>variants.has(id)):[]);
    }catch{return new Set();}
  }
  function notify(message){
    clearTimeout(toastTimer);toast.textContent=message;
    toastTimer=setTimeout(()=>{toast.textContent="";},2700);
  }
  function saveFavorite(id){
    if(!variants.has(id))return;
    if(stars.has(id))stars.delete(id);else stars.add(id);
    try{localStorage.setItem(storageKey,JSON.stringify([...stars]));}
    catch{notify("Браузер заблокировал сохранение избранного.");}
    mast();
  }
  function mast(){
    favoriteButton.innerHTML=icon("star")+" Избранное"+(stars.size?` <span class="fav-count">${n(stars.size)}</span>`:"");
    favoriteButton.setAttribute("aria-pressed",String(favoritesOnly));
  }
  function renderCatalog(){
    const term=query.value.trim().toLowerCase();
    groups.innerHTML=Lab.registry.map(group=>{
      const list=group.items.filter(c=>[c.title,c.id,c.category,group.name,...c.variants.map(v=>v.id)].some(t=>t?.toLowerCase().includes(term)));
      if(!list.length)return "";
      return `<details data-category="${x(group.name)}" ${term||expanded.has(group.name)?"open":""}>
        <summary>${icon("chevron")}${x(group.name)}</summary><div class="catalog-group">
        ${list.map(c=>`<button class="catalog-item" type="button" data-component="${c.id}" aria-current="${!favoritesOnly&&c===current}">
          <span>${x(c.title)}</span><small>${c.variants.length}</small></button>`).join("")}</div></details>`;
    }).join("")||'<p class="catalog-empty">Компоненты не найдены</p>';
  }
  function setCatalog(open){
    catalog.classList.toggle("open",open);
    catalogButton.setAttribute("aria-expanded",String(open));
  }
  function choose(component,key,focus=true){
    if(component!==current){
      current=component;config=defaults(current);chosen=key??component.variants[0].key;
      shown=new Set([chosen,...component.variants.filter(v=>v.key!==chosen).slice(0,1).map(v=>v.key)]);
    }
    if(key){chosen=key;compare=false;}
    favoritesOnly=false;
    setCatalog(false);renderCatalog();render();
    if(focus)main.focus({preventScroll:true});
  }
  function favoriteControl(id){
    return button(icon("star"),`data-star="${id}" aria-label="Избранное · ${id}" aria-pressed="${stars.has(id)}" title="Избранное"`,"icon-control bookmark");
  }
  function renderFavorites(){
    const ids=[...stars].sort();
    main.innerHTML=`<header class="work-heading"><div><h1>Избранное</h1>
      <p>${ids.length?n(ids.length)+" выбранных вариантов":"Отмечайте варианты звёздочкой в заголовке."}</p></div>
      <div class="heading-actions">${button(icon("download")+" TXT",`data-export="txt" ${ids.length?"":"disabled"}`)}
      ${button(icon("download")+" JSON",`data-export="json" ${ids.length?"":"disabled"}`)}</div></header>
      ${ids.length?`<ul class="favorites-list">${ids.map(id=>{
        const {item,component}=variants.get(id);
        return `<li class="favorite-row"><button type="button" class="fav-label" data-open-favorite="${id}">
          <strong>${x(component.title)} · ${x(item.title)}</strong><code>${id}</code></button>${favoriteControl(id)}</li>`;
      }).join("")}</ul>`:Lab.empty("Пока ничего не отмечено","","star")}`;
  }
  function demoTools(){
    const controls=current.controls??[];
    const stateOptions=current.renderer==="table"?[["ready","Данные"],["loading","Загрузка"],["empty","Нет данных"],["none","Нет результатов"]]:
      current.renderer==="indicators"?[["normal","Обычное"],["critical","Критическое"],["filled","Заполнено"]]:[["ready","Доступны"],["disabled","Недоступны"]];
    return (controls.includes("state")?field("Состояние",select("state",stateOptions,config.state)):"")+
      (controls.includes("count")?field("Записи",select("count",[[6,"6"],[24,"24"],[240,"240"],[1000,"1 000"]],config.count)):"")+
      (controls.includes("density")?`<label class="check-line"><input name="compact" type="checkbox" ${config.compact?"checked":""}> Плотнее</label>`:"");
  }
  function render(){
    Lab.closeMenu();
    mast();
    if(favoritesOnly){renderFavorites();return;}
    const matched=current.variants.filter(v=>compare?shown.has(v.key):v.key===chosen);
    const tools=demoTools(),reset=button(icon("reset")+" Сбросить","data-reset","quiet");
    main.innerHTML=`<header class="work-heading">
      <div><p class="crumb">${x(Lab.registry.find(group=>group.items.includes(current)).name)}</p>
      <h1>${x(current.title)}</h1>${current.description?`<p>${x(current.description)}</p>`:""}</div>
      <div class="heading-actions">${button(icon("compare")+" Сравнить",`data-compare aria-pressed="${compare}"`)}</div></header>
      <section class="work-controls" aria-label="Управление образцами">
        <div class="variants" role="group" aria-label="Варианты"><span class="variants-label">Варианты</span>
          ${current.variants.map(v=>button(v.label,`data-variant="${v.key}" aria-pressed="${compare?shown.has(v.key):v.key===chosen}" title="${x(v.title)}"`,"variant-chip")).join("")}
        ${tools?"":`<span class="reset-inline">${reset}</span>`}</div>
        ${tools?`<div class="toolbar"><div class="field-group">${tools}</div>${reset}</div>`:""}
      </section>
      <div class="samples ${compare&&matched.length>1?"compare":""}">
        ${matched.map(v=>`<article class="sample" data-sample="${v.id}"><header class="sample-head"><div class="sample-head-left">
          <span class="origin-mark ${v.origin==="experiment"?"experiment":""}">${v.label}</span>
          <div><strong>${x(v.title)}</strong><code>${v.id}</code></div></div>${favoriteControl(v.id)}</header>
          <div class="sample-body ${v.origin==="existing"?"original":""}"></div><div class="sample-foot" aria-live="polite"></div></article>`).join("")}
      </div>`;
    matched.forEach(variant=>{
      const root=main.querySelector(`[data-sample="${variant.id}"]`);
      Lab.renderers[current.renderer](root.querySelector(".sample-body"),current,variant,config,message=>{
        if(root.isConnected)root.querySelector(".sample-foot").textContent=message;
        notify(message);
      });
    });
  }
  function keepFocus(selector){main.querySelector(selector)?.focus({preventScroll:true});}
  const cdnButton=document.querySelector("#cdn-toggle");
  cdnButton.onclick=async()=>{
    if(cdnButton.getAttribute("aria-pressed")==="true"){
      LabAssets.disable();
      cdnButton.setAttribute("aria-pressed","false");
      notify("Локальная графика");return;
    }
    cdnButton.disabled=true;
    cdnButton.setAttribute("aria-busy","true");
    const enabled=await LabAssets.enable();
    cdnButton.disabled=false;
    cdnButton.removeAttribute("aria-busy");
    cdnButton.setAttribute("aria-pressed",String(enabled));
    notify(enabled?"Графика CDN подключена":"CDN недоступен. Используется графика из архива.");
  };
  query.oninput=renderCatalog;
  groups.addEventListener("toggle",event=>{
    if(event.target.nodeName!=="DETAILS"||query.value.trim())return;
    if(event.target.open)expanded.add(event.target.dataset.category);else expanded.delete(event.target.dataset.category);
  },true);
  groups.onclick=event=>{
    const id=event.target.closest("[data-component]")?.dataset.component;
    if(id)choose(components.find(c=>c.id===id));
  };
  catalogButton.onclick=()=>{setCatalog(!catalog.classList.contains("open"));if(catalog.classList.contains("open"))query.focus();};
  favoriteButton.onclick=()=>{favoritesOnly=!favoritesOnly;renderCatalog();render();};
  document.addEventListener("keydown",event=>{
    if(event.key==="/"&&!event.target.matches("input,textarea,select")&&!document.querySelector("dialog[open]")){
      event.preventDefault();if(innerWidth<=740)setCatalog(true);query.focus();
    }
  });
  main.onclick=event=>{
    const b=event.target.closest("button");if(!b)return;
    const d=b.dataset;
    if(d.openFavorite){const {item,component}=variants.get(d.openFavorite);choose(component,item.key);return;}
    if(d.star){saveFavorite(d.star);if(favoritesOnly){renderFavorites();keepFocus("[data-open-favorite]");}else b.setAttribute("aria-pressed",String(stars.has(d.star)));return;}
    if(d.export){
      const ids=[...stars].sort();
      if(d.export==="txt")download("AstraJourney-UI-favorites.txt",ids.join("\n")+"\n");
      else download("AstraJourney-UI-favorites.json",JSON.stringify(ids,null,2)+"\n","application/json");
      notify("Список вариантов экспортирован");return;
    }
    if(d.reset!==undefined){
      config=defaults(current);toast.textContent="";render();keepFocus("[data-reset]");return;
    }
    if(d.compare!==undefined){
      compare=!compare;
      if(compare&&!shown.has(chosen))shown.add(chosen);
      render();keepFocus("[data-compare]");return;
    }
    if(d.variant){
      const key=d.variant;
      if(compare){if(shown.has(key)){if(shown.size>1)shown.delete(key);}else shown.add(key);}
      else chosen=key;
      render();keepFocus(`[data-variant="${key}"]`);
    }
  };
  main.addEventListener("change",event=>{
    if(!event.target.closest(".work-controls"))return;
    const {name,value,checked}=event.target;
    if(name==="state")config.state=value;
    if(name==="count")config.count=Number(value);
    if(name==="compact")config.compact=checked;
    render();keepFocus(`.work-controls [name="${name}"]`);
  });
  for(const node of document.querySelectorAll("[data-icon]"))node.innerHTML=icon(node.dataset.icon);
  renderCatalog();render();
})();
