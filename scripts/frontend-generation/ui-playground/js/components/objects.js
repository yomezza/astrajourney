(() => {
  "use strict";
  const {x,n,icon,button,picture,select,field,empty}=Lab;
  const data=PlaygroundData;
  const sites=Object.entries(data.sites).flatMap(([star,items])=>items.map(item=>({...item,star})));
  const types={"Каменистая":"rocky","Ледяная":"icy","Садовый мир":"garden","Газовый гигант":"gas","Лавовая":"lava",
    "Вулканическая":"lava","Пустынная":"desert","Орбитальная станция":"station","Пояс астероидов":"asteroids","Ледяное поле":"ice-field","Чёрная дыра":"black-hole"};
  const model=file=>"assets/objects/object-"+file+".svg";
  const dateUnit=" с";
  const ships=data.hulls.map(h=>({id:h.id,name:h.name,kind:h.role,asset:"assets/ships/"+h.model,
    facts:[["Длина",n(h.length)+" м"],["Трюм",n(h.cargo)+" ед."],["Бак",n(h.fuel)+" ед."],
      ["Расход на прыжок",n(h.jump_fuel)+" ед."],["Прыжок",n(h.jump_seconds)+dateUnit],["Оснащение",n(h.module_limit)+" ед."]],
    description:h.description,caption:"Корпус",action:"Сравнить корпус"}));
  const classNames={O:"Голубая",B:"Голубовато-белая",A:"Белая",F:"Жёлто-белая",G:"Жёлтая",K:"Оранжевая",M:"Красная"};
  const stars=Object.entries(classNames).map(([cls,name])=>{
    const real=data.stars.find(star=>star.class===cls);
    return {id:"class-"+cls,name:real?.name??"Звезда класса "+cls,kind:"Звезда · "+name,asset:model("star-"+cls.toLowerCase()),
      caption:"Спектральный класс "+cls,facts:[["Класс",cls],...(real?[["Масса",n(real.mass)+" M☉"],["Светимость",n(real.luminosity)+" L☉"]]:[])],action:"Показать систему"};
  });
  const systems=data.stars.map(s=>({id:String(s.id),name:s.name,kind:"Звёздная система",asset:model("star-"+s.class.toLowerCase()),
    caption:"Система "+s.name,facts:[["Объекты",n(data.sites[s.id].length)],["Орбитальные станции",n(data.sites[s.id].filter(o=>o.kind==="Орбитальная станция").length)],
      ["Масса звезды",n(s.mass)+" M☉"]],action:"Открыть систему"}));
  const planets=sites.filter(o=>o.details).map(o=>({id:o.name,name:o.name,kind:o.kind,asset:model(types[o.kind]??"unknown"),
    caption:"Система ED-"+o.star.padStart(4,"0"),facts:[["Орбита",n(o.orbit)+" а. е."],["Масса",n(o.details.mass)+" M⊕"],["Гравитация",n(o.details.gravity)+" g"],
      ["Температура",n(o.details.temperature)+" K"],["Атмосфера",o.details.atmosphere]],action:"Показать орбиту"}));
  const stations=sites.filter(o=>o.kind==="Орбитальная станция").map(o=>({id:o.name,name:o.name,kind:o.kind,asset:model("station"),
    caption:"Орбитальная станция",facts:[["Орбита",n(o.orbit)+" а. е."],["Объект",o.id==="station"?"Основной порт":"Дополнительный порт"]],action:"Просмотреть рынок"}));
  const deposits=sites.filter(o=>o.planet>=101).map(site=>({id:site.name,name:site.name,kind:site.kind,asset:model(types[site.kind]??"unknown"),
    caption:"Месторождение",facts:[["Качество",site.quality],["Концентрация",n(site.concentration)+"%"],["Орбита",n(site.orbit)+" а. е."]],
    description:site.resources.map(id=>data.resources.find(r=>r.id===id)?.name).filter(Boolean).join(" · "),action:"Сведения о добыче"}));
  const resources=data.resources.map(r=>({id:r.id,name:r.name,code:r.code,kind:r.kind,caption:r.rarity??"Ресурс",
    facts:[["Базовая цена",n(r.price)+" CR"],["Категория",r.kind],["Редкость",r.rarity]],
    description:r.description,action:"Сведения о ресурсе"}));
  const equipment=data.equipment.map(e=>({id:e.id,name:e.name+" · "+e.rating,kind:"Оснащение",code:e.rating,
    facts:[["Размер",n(e.size)+" ед."],["Цена",n(e.price)+" CR"]]}));
  const rawKinds=Object.entries(types).reduce((out,[kind,file])=>{
    if(!out.some(o=>o.id===file))out.push({id:file,name:kind,kind:"SVG объекта",asset:model(file)});
    return out;
  },[]);
  const graphics=[
    ["Корабли",ships],["Звёзды",stars],["Планеты и другие объекты",rawKinds],
    ["Месторождения",deposits],["Станции",stations],
  ];
  const byType={ship:ships,star:stars,planet:planets,system:systems,station:stations,deposit:deposits,resource:resources};
  function facts(list,cls=""){return `<dl class="facts ${cls}">${list.map(([title,value])=>`<div><dt>${x(title)}</dt><dd>${x(value)}</dd></div>`).join("")}</dl>`;}
  function objectRow(o,add=""){
    return `<div class="object-inline">${picture(o)}<div><strong>${x(o.name)}</strong><small>${x(o.kind)}</small></div>${add}</div>`;
  }
  Lab.renderers.world=(host,component,variant,config,report)=>{
    const mode=variant.key,type=component.kind,collection=byType[type],option=config.object;
    const o=collection.find(item=>item.id===option)??(type==="star"?collection[4]:collection[0]);
    const pick=field("Объект",select("object",collection.map(o=>[o.id,o.name]),o.id));
    function paint(item){
      const features=mode==="A"?facts(item.facts.slice(0,3),"facts-inline"):facts(item.facts,mode==="B"?"":"facts-block");
      const action=button(item.action,'data-object-action',mode==="C"?"control":"control compact");
      if(mode==="A")return `<section class="world-peek">${objectRow(item,action)}${features}</section>`;
      if(mode==="B")return `<section class="world-inspector">
        <header><div>${x(item.caption)}</div><h3>${x(item.name)}</h3></header>
        <div class="world-reading"><figure>${picture(item)}</figure>${features}</div>
        <div class="row">${action}</div></section>`;
      return `<section class="world-dossier">
        <header><figure>${picture(item)}</figure><div><h3>${x(item.name)}</h3><span>${x(item.caption)}</span></div></header>
        ${item.description?`<p>${x(item.description)}</p>`:""}${features}
        <footer>${action}${button(icon("dots"),'data-object-action aria-label="Действия объекта"',"icon-control")}</footer></section>`;
    }
    host.innerHTML=`<div class="object-picker">${pick}</div><div class="world-preview"></div>`;
    const view=host.querySelector(".world-preview");
    let item=o;
    view.innerHTML=paint(item);
    host.querySelector("select").onchange=event=>{
      item=collection.find(candidate=>candidate.id===event.target.value);
      view.innerHTML=paint(item);
    };
    view.onclick=event=>{const action=event.target.closest("[data-object-action]");if(action)report((action.getAttribute("aria-label")||action.textContent)+" · "+item.name);};
  };
  Lab.renderers.graphics=(host,component,variant,config,report)=>{
    const mode=variant.key;
    host.innerHTML=`<div class="row gallery-pickers">${field("Группа",select("group",graphics.map(([name],i)=>[String(i),name]),"0"))}
      ${field("Изображение",'<select name="asset"></select>')}
      ${field("Размер",select("size",[["small","Малый"],["medium","Средний"],["large","Крупный"]],"medium"))}</div><div class="gallery-preview"></div>`;
    const group=host.querySelector("[name=group]"),asset=host.querySelector("[name=asset]"),size=host.querySelector("[name=size]");
    const preview=host.querySelector(".gallery-preview");
    function refresh(){
      const rows=graphics[+group.value][1],o=rows.find(item=>item.id===asset.value)??rows[0];
      preview.className="gallery-preview art-"+size.value;
      if(mode==="A")preview.innerHTML=`<figure class="image-stand">${picture(o)}<figcaption>${x(o.name)} · ${x(o.kind)}</figcaption></figure>`;
      if(mode==="B")preview.innerHTML=`<section class="world-inspector"><div class="world-reading">
        <figure>${picture(o)}</figure><div><h3>${x(o.name)}</h3><p>${x(o.kind)}</p>${facts((o.facts??[]).slice(0,3))}</div></div></section>`;
      if(mode==="C")preview.innerHTML=`<div class="object-tile-list">${rows.map(item=>`<button class="object-option" type="button" aria-pressed="${item.id===o.id}" data-pick="${x(item.id)}">${objectRow(item)}</button>`).join("")}</div>`;
      if(mode==="D")preview.innerHTML=`<div class="table-wrap table-exp"><table><thead><tr><th>Объект</th><th>Тип</th><th>Характеристика</th></tr></thead>
        <tbody>${rows.map(item=>`<tr ${item.id===o.id?'data-selected="true"':""}><td>${button(picture(item)+x(item.name),`data-pick="${x(item.id)}"`,"object-cell")}</td><td>${x(item.kind)}</td>
        <td>${x(item.facts?.[0]?.join(" · ")??"—")}</td></tr>`).join("")}</tbody></table></div>`;
    }
    group.onchange=()=>{
      asset.replaceChildren(...graphics[+group.value][1].map(item=>new Option(item.name,item.id)));
      refresh();
    };
    asset.onchange=size.onchange=refresh;
    preview.onclick=event=>{
      const choice=event.target.closest("[data-pick]");if(!choice)return;
      asset.value=choice.dataset.pick;refresh();asset.focus();report("Выбрано · "+asset.selectedOptions[0].textContent);
    };
    group.onchange();
  };

  Lab.renderers.list=(host,component,variant,config,report)=>{
    const groupOptions=[["ships","Корабли",ships],["resources","Ресурсы",resources],["stations","Станции",stations],
      ["systems","Системы",systems],["equipment","Оснащение",equipment]];
    const mode=variant.key;
    if(mode==="D"){
      host.innerHTML=`<div class="tree">${groupOptions.map(([id,title,items],i)=>`<details ${i===0?"open":""}>
        <summary>${title} <small>${n(items.length)}</small></summary>${items.slice(0,7).map(o=>button(x(o.name),`data-tree="${x(o.name)}"`,"tree-choice")).join("")}</details>`).join("")}</div>`;
      host.onclick=event=>{const b=event.target.closest("[data-tree]");if(b){
        host.querySelector("[aria-current=true]")?.removeAttribute("aria-current");b.setAttribute("aria-current","true");report("Выбрано · "+b.dataset.tree);
      }};
      return;
    }
    host.innerHTML=`<div class="row gallery-pickers">${field("Каталог",select("list",groupOptions.map(([id,name])=>[id,name]),"ships"))}
      ${field("Поиск",'<input type="search" data-list-query placeholder="Поиск по названию">')}</div>
      <div class="picker-list"></div><p class="list-selection" aria-live="polite"></p>`;
    const group=host.querySelector("select"),query=host.querySelector("input"),list=host.querySelector(".picker-list"),selection=host.querySelector(".list-selection");
    const chosen=new Set();
    function paint(){
      const items=groupOptions.find(([id])=>id===group.value)[2],term=query.value.toLowerCase().trim();
      const matches=items.filter(o=>(o.name+" "+o.kind).toLowerCase().includes(term));
      list.innerHTML=matches.length?matches.map(o=>`<div class="pick-entry">${button(mode==="B"?objectRow(o):x(o.name),
        `data-pick="${x(o.id)}" aria-pressed="${chosen.has(o.id)}"`,"pick-row")} ${mode==="C"?button(icon("dots"),
        `data-action-item="${x(o.id)}" aria-label="Действия · ${x(o.name)}"`,"icon-control"):""}</div>`).join(""):empty("Объекты не найдены");
      const labels=items.filter(o=>chosen.has(o.id)).map(o=>o.name);
      selection.textContent=labels.length?"Выбрано · "+labels.join(", "):"Выбор не сделан";
    }
    group.onchange=()=>{chosen.clear();query.value="";paint();};
    query.oninput=paint;
    list.onclick=event=>{
      const b=event.target.closest("button");if(!b)return;
      const item=b.dataset.pick??b.dataset.actionItem,rows=groupOptions.find(([id])=>id===group.value)[2],row=rows.find(o=>o.id===item);
      if(!row)return;
      if(b.hasAttribute("data-action-item")){report("Сведения · "+row.name);return;}
      if(mode==="C")chosen.has(item)?chosen.delete(item):chosen.add(item);
      else{chosen.clear();chosen.add(item);}
      paint();
      [...list.querySelectorAll("[data-pick]")].find(el=>el.dataset.pick===item)?.focus({preventScroll:true});
    };
    paint();
  };
})();
