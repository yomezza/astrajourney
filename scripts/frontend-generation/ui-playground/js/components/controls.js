(() => {
  "use strict";
  const {x,n,icon,button,field,select,empty}=Lab;
  const data=PlaygroundData;
  let stack=[],menuOwner=null;
  function trim(depth){
    while(stack.length>depth){
      const removed=stack.pop();removed.owner?.setAttribute("aria-expanded","false");removed.node.remove();
    }
  }
  function closeMenu(returnFocus=false){
    const owner=menuOwner;trim(0);menuOwner=null;
    if(returnFocus&&owner?.isConnected)owner.focus({preventScroll:true});
  }
  Lab.closeMenu=closeMenu;
  function menu(items,owner,point,variant="ORIGINAL",sub=false){
    if(!sub){closeMenu();menuOwner=owner;}
    const node=document.createElement("div");
    node.className="menu-layer "+(variant==="ORIGINAL"?"original":"menu-"+variant.toLowerCase());
    node.setAttribute("role","menu");node.setAttribute("aria-label",sub?"Подменю действий":"Действия объекта");
    for(const entry of items){
      if(entry.group){const heading=document.createElement("p");heading.className="menu-group";heading.textContent=entry.group;node.append(heading);continue;}
      const b=document.createElement("button");b.type="button";b.tabIndex=-1;b.setAttribute("role","menuitem");
      b.innerHTML=(entry.icon?icon(entry.icon):"")+x(entry.name)+(entry.reason?`<small>${x(entry.reason)}</small>`:"");
      if(entry.reason)b.setAttribute("aria-disabled","true");
      if(entry.danger)b.classList.add("is-danger");
      if(entry.children){
        b.setAttribute("aria-haspopup","menu");b.setAttribute("aria-expanded","false");
        b.innerHTML+=icon("chevron");
        const reveal=(focus=true)=>{
          trim(stack.findIndex(s=>s.node===node)+1);
          const rect=b.getBoundingClientRect();
          menu(entry.children,b,{x:rect.right+3,y:rect.top,left:rect.left,focus},variant,true);
        };
        b.onclick=()=>reveal();
        b.onpointerenter=event=>{if(event.pointerType==="mouse")reveal(false);};
        b.onkeydown=event=>{if(event.key==="ArrowRight"){event.preventDefault();reveal();}};
      }else{
        b.onpointerenter=()=>trim(stack.findIndex(s=>s.node===node)+1);
        b.onclick=()=>{if(!entry.reason){closeMenu(true);entry.action?.();}};
      }
      node.append(b);
    }
    node.onkeydown=event=>{
      const buttons=[...node.querySelectorAll("button")],current=buttons.indexOf(document.activeElement);
      if(["ArrowDown","ArrowUp","Home","End"].includes(event.key)){
        event.preventDefault();
        const i=event.key==="Home"?0:event.key==="End"?buttons.length-1:(current+(event.key==="ArrowDown"?1:-1)+buttons.length)%buttons.length;
        buttons[i]?.focus();
      }else if(event.key==="ArrowLeft"&&sub){
        event.preventDefault();trim(stack.length-1);owner.focus();
      }else if(event.key==="Escape"){
        event.preventDefault();event.stopPropagation();closeMenu(true);
      }else if(event.key==="Tab")closeMenu(true);
    };
    document.body.append(node);
    owner.setAttribute("aria-expanded","true");
    stack.push({node,owner});
    const {width,height}=node.getBoundingClientRect();
    const left=point.left!==undefined&&point.x+width>innerWidth-5?point.left-width-3:point.x;
    const top=point.y+height>innerHeight-5&&point.above!==undefined?point.above-height-4:point.y;
    node.style.left=Math.max(5,Math.min(innerWidth-width-5,left))+"px";
    node.style.top=Math.max(5,Math.min(innerHeight-height-5,top))+"px";
    if(point.focus!==false)node.querySelector("button")?.focus({preventScroll:true});
  }
  document.addEventListener("pointerdown",event=>{
    if(stack.length&&!stack.some(s=>s.node.contains(event.target))&&!menuOwner?.contains(event.target))closeMenu();
  });
  document.addEventListener("scroll",event=>{
    if(stack.length&&!stack.some(s=>s.node.contains(event.target)))closeMenu();
  },true);
  window.addEventListener("resize",()=>closeMenu());
  function atButton(b){
    const r=b.getBoundingClientRect();return {x:r.left,y:r.bottom+4,above:r.top};
  }
  function confirm(owner,title,text,accept){
    const dialog=document.createElement("dialog");
    dialog.setAttribute("aria-labelledby","confirm-heading");
    dialog.innerHTML=`<form method="dialog"><h3 id="confirm-heading">${x(title)}</h3><p>${x(text)}</p>
      <div class="row"><button class="control" value="cancel" autofocus>Отмена</button><button class="control primary" value="confirm">Подтвердить</button></div></form>`;
    document.body.append(dialog);
    dialog.onclose=()=>{dialog.remove();owner?.focus();if(dialog.returnValue==="confirm")accept();};
    dialog.showModal();
  }
  Lab.confirm=confirm;

  Lab.renderers.buttons=(host,component,variant,config,report)=>{
    const original=variant.key==="ORIGINAL",mode=variant.key;
    const c=original?"game-button":"demo-button";
    const b=(label,kind,css="",etc="")=>`<button class="${c} ${css}" type="button" data-press="${kind}" ${etc}>${label}</button>`;
    const disabled=config.state==="disabled"?"disabled":"";
    const mainClass=original?"primary-action":mode==="A"?"solid":mode==="B"?"outline-action":"quiet-action";
    host.innerHTML=`<div class="button-set">
      <div class="button-line"><span>Основное действие</span><div class="row">
        ${b("Запустить маршрут","press",mainClass,disabled)}${b("Предпросмотр","press","",disabled)}
        ${b(icon("route")+" Маршрут","press",mode==="C"?"quiet-action":"",disabled)}</div></div>
      <div class="button-line"><span>Компактные действия</span><div class="row">
        ${b("Снять","press","compact",disabled)}${b(icon("info"),"press","compact icon-only",'aria-label="Информация" '+disabled)}
        ${b("Действия "+icon("down"),"menu","compact",'aria-haspopup="menu" aria-expanded="false" '+disabled)}
        ${b("Закладка","toggle","compact",'aria-pressed="false" '+disabled)}</div></div>
      <div class="button-line"><span>Состояния</span><div class="row">
        ${b("Операция недоступна","press","","disabled")}
        ${b("Отправить команду","busy","",disabled)}
        ${b(icon("bin")+" Отменить резерв","danger","is-danger",disabled)}
        ${b(icon("check")+" Подтвердить","confirm","is-confirm",disabled)}</div></div>
      <div class="button-line"><span>Группа</span><div class="segments" role="group" aria-label="Инструмент">
        ${["Трюм","Склад","Верфь"].map((item,i)=>b(item,"segment","compact",`aria-pressed="${i===0}" ${disabled}`)).join("")}</div></div>
    </div>`;
    host.onclick=event=>{
      const el=event.target.closest("[data-press]");if(!el)return;
      const name=el.getAttribute("aria-label")||el.textContent.trim();
      switch(el.dataset.press){
        case "press":report(name+" · нажатие");break;
        case "toggle":el.setAttribute("aria-pressed",String(el.getAttribute("aria-pressed")!=="true"));report("Закладка переключена");break;
        case "segment":
          for(const sibling of el.parentNode.children)sibling.setAttribute("aria-pressed",String(sibling===el));
          report("Выбрано · "+name);break;
        case "busy":{
          el.disabled=true;el.setAttribute("aria-busy","true");el.innerHTML='<i class="spinner"></i> Выполняется…';
          setTimeout(()=>{if(el.isConnected){el.disabled=false;el.removeAttribute("aria-busy");el.textContent=name;report("Команда выполнена");}},900);
          break;
        }
        case "danger":case "confirm":confirm(el,name,el.dataset.press==="danger"?"Отменить тестовый резерв на станции ED-0001 · PORT 1?":"Подтвердить тестовую команду для корабля «Пилигрим»?",()=>report(name+" · подтверждено"));break;
        case "menu":menu(["Открыть трюм","Показать станцию","Копировать название"].map(label=>({name:label,action:()=>report(label)})),el,atButton(el),mode);break;
      }
    };
  };

  Lab.renderers.context=(host,component,variant,config,report)=>{
    const mode=variant.key;
    host.innerHTML=`<div class="context-surface">
      ${LabAssets.image("assets/objects/object-station.svg",'width="58" height="46"')}
      <button class="context-target" type="button" aria-haspopup="menu" aria-expanded="false">
        <strong>ED-0001 · PORT 1</strong><small>Орбитальная станция · Торговый узел</small></button>
      ${button(icon("dots"),'aria-label="Действия станции" aria-haspopup="menu" aria-expanded="false" data-context',"icon-control")}
      </div><p class="sample-note context-hint">Правый клик, троеточие или клавиша меню.</p>`;
    const target=host.querySelector(".context-target"),more=host.querySelector("[data-context]");
    const option=(name,symbol,danger=false)=>({name,icon:mode==="A"||mode==="D"?symbol:null,danger,action:()=>report(name+" · ED-0001 · PORT 1")});
    function items(){
      const common=[option("Открыть сведения","info"),option("Проложить маршрут","route"),option("Посмотреть рынок","cube")];
      if(mode==="B")return [{group:"Просмотр"},...common,{group:"Закладки"},option("Сохранить станцию","star"),option("Убрать закладку","bin",true)];
      if(mode==="C")return [common[0],{name:"Навигация",children:[common[1],option("Показать систему","layers"),option("Сохранить станцию","star")]},
        {name:"Торговля",children:[common[2],option("Открыть склад","cube")]}];
      if(mode==="D")return [...common,{name:"Купить ресурсы",icon:"cube",reason:"Нужна стыковка с этой станцией"},
        {name:"Начать манёвр",icon:"route",reason:"Корабль выполняет перелёт"}];
      return [...common,option("Сохранить станцию","star")];
    }
    const open=(anchor,point)=>menu(items(),anchor,point,mode);
    more.onclick=()=>open(more,atButton(more));
    target.onclick=()=>open(target,atButton(target));
    host.firstElementChild.oncontextmenu=event=>{event.preventDefault();open(target,{x:event.clientX,y:event.clientY});};
    target.onkeydown=event=>{
      if(event.key==="ContextMenu"||event.shiftKey&&event.key==="F10"){event.preventDefault();open(target,atButton(target));}
    };
  };

  Lab.renderers.form=(host,component,variant,config,report)=>{
    const mode=variant.key,disabled=config.state==="disabled"?" disabled":"";
    const resources=data.resources.map(item=>[item.id,item.name+" · "+item.code]);
    const amount=(value=12)=>`<input name="amount" type="number" min="1" max="500" step="1" value="${value}" required>`;
    const label=(title,html)=>field(title,html);
    if(mode==="ORIGINAL"||mode==="A"){
      host.innerHTML=`<form class="lab-form ${mode==="A"?"inline-form":""}"><fieldset${disabled}>
        ${label("Корабль",select("ship",data.hulls.slice(0,5).map(h=>[h.id,h.name]),"pilgrim"))}
        ${label("Ресурс",select("resource",resources,"iron"))}
        ${label("Кол-во, ед.",mode==="A"?`<span class="stepper">${button("−",'data-step="-1" aria-label="Уменьшить количество"')}${amount()}${button("+",'data-step="1" aria-label="Увеличить количество"')}</span>`:amount())}
        ${label("Назначение",'<input name="note" type="text" placeholder="Например, для верфи" maxlength="60">')}
        <button type="submit" class="${mode==="ORIGINAL"?"game-button":"control primary"}">Проверить перенос</button>
      </fieldset><output></output></form>`;
      const form=host.querySelector("form"),input=form.elements.amount;
      host.onclick=event=>{
        const el=event.target.closest("[data-step]");if(el){el.dataset.step==="1"?input.stepUp():input.stepDown();}
      };
      form.onsubmit=event=>{
        event.preventDefault();const quantity=Number(input.value);
        form.querySelector("output").textContent=quantity>60?`Не помещается в трюм Пилигрима · лишних ${quantity-60} ед.`:`Партия · ${n(quantity)} ед. · можно перенести`;
        form.querySelector("output").classList.toggle("is-danger",quantity>60);
        if(quantity<=60)report("Перенос проверен");
      };
    }else if(mode==="B"){
      const id="picker-"+variant.id;
      host.innerHTML=`<form class="lab-form"><fieldset${disabled}>
        ${label("Найти систему",`<input type="search" data-find aria-controls="${id}" placeholder="Название или номер" autocomplete="off">`)}
        ${label("Система",`<select name="target" id="${id}" size="4" required></select>`)}
        ${label("Заметка о цели",'<input type="text" name="note" maxlength="60" placeholder="Точка маршрута">')}
        <button class="control primary" type="submit">Выбрать систему</button></fieldset><output></output></form>`;
      const form=host.querySelector("form"),target=form.elements.target,search=form.querySelector("[data-find]");
      const refresh=()=>{
        const query=search.value.toLowerCase().trim();
        const stars=data.stars.filter(star=>star.name.toLowerCase().includes(query)||String(star.id)===query);
        const selected=target.value;
        target.replaceChildren(...stars.map(star=>new Option(star.name+" · класс "+star.class,star.id,false,String(star.id)===selected)));
        if(target.selectedIndex<0&&stars.length)target.selectedIndex=0;
        form.querySelector("output").textContent=stars.length?n(stars.length)+" систем":"Систем не найдено";
      };
      search.oninput=refresh;
      form.onsubmit=event=>{event.preventDefault();report("Выбрана "+data.stars.find(star=>star.id===Number(target.value))?.name);};
      refresh();
    }else{
      host.innerHTML=`<form class="lab-form"><fieldset${disabled}>
        <label class="check-line"><input type="checkbox" class="switch" name="known" role="switch" checked> Только изученные системы</label>
        <label class="check-line"><input type="checkbox" name="ports" checked> Показывать станции</label>
        <div class="radio-row" role="group" aria-label="Масштаб выборки">
          <label><input type="radio" name="scope" value="Регион" checked><span>Регион</span></label>
          <label><input type="radio" name="scope" value="Галактика"><span>Галактика</span></label></div>
        ${label("Радиус, переходов",'<input type="range" name="radius" min="1" max="12" value="5">')}
        <output></output></fieldset></form>`;
      const form=host.querySelector("form");
      const update=()=>{form.querySelector("output").textContent=`${form.elements.scope.value} · ${form.elements.radius.value} переходов · ${form.elements.known.checked?"изученные":"все системы"}${form.elements.ports.checked?" · со станциями":""}`;};
      form.oninput=update;update();
    }
  };
})();
