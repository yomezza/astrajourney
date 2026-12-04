(() => {
  "use strict";
  const {x,n,icon,button,field,select,empty}=Lab;
  const ship=PlaygroundData.hulls.find(row=>row.id==="pilgrim");
  const values=[["Класс",ship.role],["Длина",ship.length+" м"],["Трюм",ship.cargo+" ед."],["Расход на прыжок",ship.jump_fuel+" ед."]];
  const tone=(state,label)=>`<span class="status-tag ${state}">${x(label)}</span>`;
  const facts=(rows)=>`<dl class="facts">${rows.map(([name,value])=>`<div><dt>${x(name)}</dt><dd>${x(value)}</dd></div>`).join("")}</dl>`;
  Lab.renderers.information=(host,component,variant,config,report)=>{
    const tooltip=`<span class="tip-anchor"><button type="button" class="icon-control" aria-label="Что такое расход на прыжок" aria-describedby="${variant.id}-tip">${icon("info")}</button>
      <span class="tip" role="tooltip" id="${variant.id}-tip">Расход топлива на один переход по гиперлинии.</span></span>`;
    if(variant.key==="A")host.innerHTML=`<div class="info-lines"><header><h3>Пилигрим <small>№ 41</small></h3>${tone("ok","Состыкован")}</header>
      ${facts(values)}<div class="row"><span class="muted">Гиперпереход · 5 с</span>${tooltip}</div></div>`;
    if(variant.key==="B")host.innerHTML=`<h3 class="demo-heading">После сделки <small>ED-0001 · PORT 1</small></h3>
      <div class="metrics"><div><span>Баланс</span><strong>42 180 <small>CR</small></strong></div>
      <div><span>Продажа руды</span><strong class="ledger-income">+3 180 <small>CR</small></strong></div>
      <div><span>Покупка льда</span><strong class="ledger-expense">−426 <small>CR</small></strong></div></div>
      <p class="notes-divider">Личный кошелёк пилота</p>`;
    if(variant.key==="C")host.innerHTML=`<article class="inner-card"><header><h3>Рейс ED-0001 → ED-0005</h3>${tone("warn","Недостаточно топлива")}</header>
      <p>Пилигрим № 41 · у станции</p><div class="status-strip">${tone("ok","1 переход")}${tone("neutral","5 с")}${tone("bad","Требуется 2 ед.")}</div>
      ${button("Проверить бак",'data-info')}${tooltip}</article>`;
    const action=host.querySelector("[data-info]");if(action)action.onclick=()=>report("Пилигрим · сведения о баке");
  };

  const metrics=[
    ["fuel","Топливо"," ед.",40,24],["cargo","Трюм"," ед.",60,37],["warehouse","Лимит ресурса на складе"," ед.",1000000000,713300000],
    ["research","Исследование"," объектов",12,5],["mining","Добыча"," с",10,3],["travel","Гиперпереход"," с",5,2],
  ];
  Lab.renderers.indicators=(host,component,variant,config,report)=>{
    const mode=variant.key;
    host.innerHTML=`<div class="row gallery-pickers">${field("Показатель",select("metric",metrics.map(([id,name])=>[id,name]),"fuel"))}
      ${button("Продвинуть операцию","data-tick")}</div><div class="indicator-area"></div>`;
    const view=host.querySelector(".indicator-area"),picker=host.querySelector("select");
    let offset=0;
    function paint(){
      const [id,title,unit,max,base]=metrics.find(([id])=>id===picker.value);
      const value=config.state==="critical"?Math.max(1,Math.floor(max*.08)):config.state==="filled"?max:Math.min(max,base+offset);
      const fraction=value/max;
      const progress=!["fuel","cargo","warehouse"].includes(id);
      const message=id==="fuel"&&fraction<.15?"Недостаточно топлива":value===max?
        progress?"Операция завершена":"Заполнено":id==="research"?"Открывается следующий объект":
          id==="mining"?"До следующего тика · "+(max-value)+" с":id==="travel"?"До прибытия · "+(max-value)+" с":"В пределах вместимости";
      const colored=config.state==="critical"?"bad":value===max?"ok":"neutral";
      const amount=n(value)+" / "+n(max)+unit;
      const gauge=mode==="A"?`<progress max="${max}" value="${value}" aria-label="${title}"></progress>`:
        mode==="B"?`<div class="seg-gauge" role="progressbar" aria-label="${title}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="${max}">${Array.from({length:10},(_,i)=>`<i class="${i/10<fraction?"filled":""}"></i>`).join("")}</div>`:"";
      view.innerHTML=`<div class="indicator-card ${colored} ${mode==="C"?"indicator-numeric":""}">
        <div class="indicator-top"><strong>${title}</strong><b>${amount}</b></div>${gauge}<p>${message}</p></div>`;
      host.querySelector("[data-tick]").disabled=!progress||config.state!=="ready"||value===max;
    }
    host.querySelector("[data-tick]").onclick=()=>{offset++;paint();report("Показатель обновлён");};
    picker.onchange=()=>{offset=0;paint();};paint();
  };

  function operation(){return `<div class="queue-body">${tone("neutral","Ожидает вылета")}${facts([["Корабль","Пилигрим № 41"],["Отправление","ED-0001"],["Назначение","ED-0005"],["Длительность","5 с"]])}</div>`;}
  function tabs(host,variant){
    const panels=[["Обзор",operation()],["Груз",facts([["Железо","18 ед."],["Водяной лёд","12 ед."]])],
      ["Операции",tone("warn","Ожидает подтверждения")]];
    const id=variant.id;
    host.innerHTML=`<div class="inner-card"><div class="tabrow" role="tablist" aria-label="Сведения о рейсе">
      ${panels.map(([title],i)=>`<button role="tab" id="${id}-tab-${i}" aria-controls="${id}-panel-${i}" aria-selected="${i===0}" tabindex="${i===0?0:-1}" type="button">${title}</button>`).join("")}</div>
      ${panels.map(([,html],i)=>`<div class="tab-panel" role="tabpanel" tabindex="0" id="${id}-panel-${i}" aria-labelledby="${id}-tab-${i}" ${i?"hidden":""}>${html}</div>`).join("")}</div>`;
    const buttons=[...host.querySelectorAll("[role=tab]")],bodies=[...host.querySelectorAll("[role=tabpanel]")];
    function set(i){
      buttons.forEach((b,index)=>{b.setAttribute("aria-selected",String(index===i));b.tabIndex=index===i?0:-1;bodies[index].hidden=index!==i;});
      buttons[i].focus();
    }
    buttons.forEach((button,i)=>{
      button.onclick=()=>set(i);
      button.onkeydown=event=>{
        const keys={ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3,Home:0,End:2};
        if(event.key in keys){event.preventDefault();set(keys[event.key]);}
      };
    });
  }

  Lab.renderers.container=(host,component,variant,config,report)=>{
    const mode=variant.key;
    if(mode==="B"){tabs(host,variant);return;}
    if(mode==="A")host.innerHTML=`<section class="inner-card"><header><h3>Маршрут</h3>${button(icon("dots"),'data-tool="Действия" aria-label="Действия панели"',"icon-control")}</header>
      ${operation()}<details class="fold"><summary>Расчёт расхода</summary>${facts([["Переходы","1"],["Топливо","2 ед."],["Остаток к прибытию","22 ед."]])}</details></section>`;
    if(mode==="C")host.innerHTML=`<div class="row gallery-pickers">
      ${button("Диалог подтверждения","data-confirm")}${button("Модальное окно","data-modal")}</div>
      <div class="inner-card">${facts([["Объект","Бронь на станции ED-0001"],["Груз","Водяной лёд · 12 ед."],["Статус","Ожидает получения"]])}</div>`;
    if(mode==="D")host.innerHTML=`<div class="panel-stand">
      <div class="row tools"><span>Инструменты</span>
      ${button(icon("layers"),'data-panel="float" aria-label="Плавающее окно"',"icon-control")}
      ${button(icon("cube"),'data-panel="aside" aria-label="Боковая панель"',"icon-control")}
      ${button(icon("info"),'data-panel="popover" aria-label="Всплывающая панель"',"icon-control")}</div>
      <div class="panel-target"></div></div>`;
    host.onclick=event=>{
      const b=event.target.closest("button");if(!b)return;
      if(b.hasAttribute("data-tool"))report("Открыты действия панели");
      if(b.hasAttribute("data-confirm"))Lab.confirm(b,"Отменить резерв","Станция ED-0001 · PORT 1, водяной лёд ×12. После отмены тестовый резерв освободится.",()=>report("Резерв отменён"));
      if(b.hasAttribute("data-modal")){
        const modal=document.createElement("dialog");modal.setAttribute("aria-label","Сведения о резерве");
        modal.innerHTML=`<h3>Сведения о резерве</h3>${operation()}<form method="dialog"><button type="submit" class="control">Закрыть</button></form>`;
        document.body.append(modal);modal.onclose=()=>{modal.remove();b.focus();};modal.showModal();
      }
      const target=host.querySelector(".panel-target");
      if(b.dataset.panel&&target){
        for(const trigger of host.querySelectorAll("[data-panel]"))trigger.setAttribute("aria-expanded",String(trigger===b));
        const title={float:"Плавающее окно",aside:"Боковая панель",popover:"Всплывающая панель"}[b.dataset.panel];
        target.innerHTML=`<section class="inner-card panel-example ${b.dataset.panel}"><header><h3>${title}</h3>
          ${button(icon("close"),'data-panel-close aria-label="Закрыть панель"',"icon-control")}</header>${operation()}</section>`;
        const floating=target.firstElementChild,close=floating.querySelector("button");
        close.onclick=()=>{target.replaceChildren();b.setAttribute("aria-expanded","false");b.focus();};
        close.focus();
        if(b.dataset.panel==="float"){
          const titlebar=floating.querySelector("header");
          titlebar.onpointerdown=event=>{
            if(event.button!==0||event.target.closest("button"))return;
            event.preventDefault();
            close.focus({preventScroll:true});
            const startX=event.clientX,startY=event.clientY;
            const {left,top,width,height}=floating.getBoundingClientRect();
            const parent=floating.offsetParent.getBoundingClientRect();
            titlebar.setPointerCapture(event.pointerId);
            titlebar.onpointermove=move=>{
              const x=Math.max(0,Math.min(parent.width-width,left-parent.left+move.clientX-startX));
              const y=Math.max(0,Math.min(parent.height-height,top-parent.top+move.clientY-startY));
              floating.style.left=x+"px";floating.style.top=y+"px";
            };
            titlebar.onlostpointercapture=()=>{titlebar.onpointermove=null;};
          };
        }
      }
    };
    host.onkeydown=event=>{if(event.key==="Escape")host.querySelector("[data-panel-close]")?.click();};
  };

  const messages={
    success:["Товар перенесён","12 ед. льда теперь на персональном складе.","check"],
    error:["Нельзя выполнить покупку","Состыкуйтесь с ED-0001 · PORT 1.","warn"],
    warning:["Недостаточно топлива","До следующего перехода не хватает 2 ед.","warn"],
    info:["Корабль прибыл","Пилигрим у станции ED-0001 · PORT 1.","info"],
    loading:["Загрузка данных","Ожидаем список станций.","signal"],
    empty:["Нет записей","В этом разделе пока нет операций.","layers"],
    disabled:["Действие недоступно","Дождитесь завершения манёвра.","info"],
    offline:["Связь потеряна","Повторите подключение для обновления данных.","signal"],
    confirmation:["Подтвердите отмену","Показать последствия перед отменой резерва.","info"],
  };
  Lab.renderers.states=(host,component,variant,config,report)=>{
    const mode=variant.key;
    host.innerHTML=`<div class="row gallery-pickers">${field("Состояние",select("message",Object.entries(messages).map(([id,[title]])=>[id,title]),"success"))}
      ${mode==="C"?button("Показать уведомление","data-pop"):""}</div><div class="state-preview"></div>`;
    const picker=host.querySelector("select"),preview=host.querySelector(".state-preview");
    function refresh(){
      const id=picker.value,[title,note,symbol]=messages[id];
      if(mode==="C"){preview.innerHTML=`<p class="muted">${x(title)} · всплывающее сообщение</p>`;return;}
      preview.innerHTML=`<section class="notice notice-${mode.toLowerCase()} notice-${id}" role="status">
        ${id==="loading"?'<i class="spinner"></i>':icon(symbol)}<div><strong>${title}</strong><p>${note}</p></div>
        ${id==="offline"?button("Повторить","data-retry"):id==="confirmation"?button("Открыть диалог","data-safe"):""}</section>`;
    }
    picker.onchange=refresh;
    host.onclick=event=>{
      if(event.target.closest("[data-retry]")){picker.value="loading";refresh();setTimeout(()=>{if(host.isConnected){picker.value="success";refresh();report("Связь восстановлена");}},750);}
      const owner=event.target.closest("[data-safe]");
      if(owner)Lab.confirm(owner,"Отменить резерв",messages.confirmation[1],()=>report("Резерв отменён"));
      if(event.target.closest("[data-pop]")){report(messages[picker.value][0]);}
    };
    refresh();
  };

  Lab.renderers.route=(host,component,variant,config,report)=>{
    const stops=[["ED-0001","Отправление"],["ED-0005","Промежуточная точка"],["ED-0013","Прибытие"]];
    let point=0;
    function paint(focus=false){
      host.innerHTML=`<div class="route-preview route-${variant.key.toLowerCase()}"><ol aria-label="Точки маршрута">${stops.map(([id,title],i)=>`<li>
        ${button(id,`data-stop="${i}" aria-pressed="${point===i}"`)}<span>${title}</span></li>`).join("")}</ol>
        <div class="row route-summary"><span>2 перехода</span><span>10 с</span><span>4 ед. топлива</span></div></div>`;
      if(focus)host.querySelector(`[data-stop="${point}"]`)?.focus({preventScroll:true});
    }
    paint();
    host.onclick=event=>{const b=event.target.closest("[data-stop]");if(b){point=+b.dataset.stop;paint(true);report("Точка · "+stops[point][0]);}};
  };
})();
