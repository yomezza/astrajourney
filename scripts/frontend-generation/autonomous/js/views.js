(() => {
  "use strict";
  const W=globalThis.AstraWorld;
  const X=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const N=value=>Number(value??0).toLocaleString("ru");
  const key=(type,id="")=>type+":"+id;
  const icon={ship:"◇",system:"✦",station:"⬡",site:"◉",route:"↗",cargo:"▤",market:"⇄",tasks:"≡",profile:"◎",company:"⬢",planet:"◍",global:"☷"};
  const names={ship:"Корабли",system:"Системы",station:"Станции",site:"Объекты",route:"Маршрут",cargo:"Трюм и склады",market:"Рынок",tasks:"Операции",profile:"Профиль и финансы",company:"Корпорация и колония",planet:"Поверхность",global:"Связь и события"};
  const starName=id=>W.starName(id);
  const resource=id=>W.resources.get(id)?.name??id;
  const btn=(label,action,attrs="",disabled="")=>`<button type="button" data-action="${X(action)}" ${attrs}${disabled?` disabled title="${X(disabled)}"`:""}>${X(label)}</button>`;
  const open=(type,id,label,cls="")=>btn(label,"open",`data-type="${X(type)}" data-id="${X(id)}" class="${cls}"`);
  const submit=(label,disabled="")=>`<button type="submit"${disabled?` disabled title="${X(disabled)}"`:""}>${X(label)}</button>`;
  const form=(action,fields,attrs="")=>`<form class="inline" data-run="${X(action)}" ${attrs}>${fields}</form>`;
  const field=(label,inner)=>`<label><span>${X(label)}</span>${inner}</label>`;
  const count=(max=10000,value=1)=>field("Кол-во",`<input name="qty" type="number" min="1" max="${Math.max(1,max)}" step="1" value="${value}" required>`);
  const text=(name,value="",placeholder="")=>`<input name="${name}" value="${X(value)}" placeholder="${X(placeholder)}" autocomplete="off">`;
  const options=(values,selected)=>values.map(([id,label])=>`<option value="${X(id)}"${String(id)===String(selected)?" selected":""}>${X(label)}</option>`).join("");
  const select=(name,values,selected,extra="")=>`<select name="${name}" ${extra}>${options(values,selected)}</select>`;
  const empty=(message)=>`<p class="empty">${X(message)}</p>`;
  const table=(headers,rows)=>`<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th scope="col">${X(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const section=(title,body)=>`<section class="section"><h3>${X(title)}</h3>${body}</section>`;
  const state=(s)=>s.position_mode==="parked"?"На поверхности":
    s.job?.type==="route"?"Гиперпереход":s.job?.type==="move"?"Манёвр":
    s.job?.type==="mine"?"Добыча":s.job?.type==="scan"?"Исследование":s.pausedScan?"Пауза исследования":
    ({docked:"Состыкован",orbit:"На орбите",approach:"У объекта"})[s.position_mode]||"Ожидает";
  const badge=(text,tone="")=>`<span class="badge ${tone}">${X(text)}</span>`;
  const point=(star,id)=>W.data.sites[star]?.find(item=>item.id===id);
  const currentPoint=s=>point(s.star,s.object);
  const meter=(label,value,max,tone="")=>`<div class="meter ${tone}"><div><span>${X(label)}</span><strong>${N(value)} / ${N(max)}</strong></div><meter min="0" max="${max}" value="${Math.min(value,max)}" aria-label="${X(label)}"></meter></div>`;
  const pAttrs=(type,id)=>`data-type="${X(type)}" data-id="${X(id)}"`;

  function fleet(app, mode="rail", filter="") {
    const matches=app.demo.state.ships.filter(s=>(s.name+" "+state(s)+" "+W.hulls.get(s.type).name).toLocaleLowerCase("ru").includes(filter.toLocaleLowerCase("ru")));
    if(mode==="table") return table(["Корабль","Состояние","Система","Топливо","Трюм"],matches.map(s=>[
      btn(`${s.name} · #${s.id}`,"ship",`data-id="${s.id}" class="${s.id===app.ship.id?"selected":""}"`),
      badge(state(s),s.job?"active":""), open("system",s.star,starName(s.star)),N(s.fuel),N(app.demo.free(s))+" свободно",
    ]));
    return `<div class="fleet-list ${mode}">${matches.map(s=>`<button class="ship-pick${s.id===app.ship.id?" selected":""}" data-action="ship" data-id="${s.id}">
      <i>${s.job?"◆":"◇"}</i><span><strong>${X(s.name)}</strong><small>${X(W.hulls.get(s.type).name)} · ${X(starName(s.star))}</small></span><em>${X(state(s))}</em></button>`).join("")||empty("Нет кораблей по запросу")}</div>`;
  }

  function cargoTable(cargo) {
    const entries=Object.entries(cargo).filter(([,qty])=>qty>0);
    if(!entries.length)return empty("Хранилище пусто");
    return table(["Ресурс","Категория","Количество"],entries.map(([id,qty])=>[
      `<b class="resource-code">${X(W.resources.get(id)?.code??id)}</b> ${X(resource(id))}`,X(W.resources.get(id)?.kind),N(qty)
    ]));
  }

  function shipPanel(app,s,tab) {
    const d=app.demo, hull=d.specs(s), base=W.hulls.get(s.type), location=currentPoint(s);
    const tabs=[["overview","Обзор"],["stats","Характеристики"],["fit","Оснащение"]];
    const tabNav=`<nav class="inline object-tabs">${tabs.map(([id,title])=>btn(title,"ship-tab",`data-id="${s.id}" data-tab="${id}" aria-pressed="${tab===id}"`)).join("")}</nav>`;
    if(tab==="stats")return tabNav+section("Характеристики корпуса",
      table(["Показатель","Базовый","Фактический"],[["Трюм",N(base.cargo),N(hull.cargo)],["Бак",N(base.fuel),N(hull.fuel)],["Переход, с",N(base.jump_seconds),N(hull.jump_seconds)],["Расход на переход",N(base.jump_fuel),N(hull.jump_fuel)],["Оснащение",N(base.module_limit),N(hull.slots)+" / "+N(hull.module_limit)],["Длина, м",N(base.length),N(hull.length)]]));
    if(tab==="fit")return tabNav+section("Оснащение",
      meter("Место под модули",hull.slots,hull.module_limit)+table(["Модуль","Класс / размер","Эффект","Размещение"],s.modules.map((m,i)=>{
        const item=W.equipment.get(m.id),e=item.effects;
        const effect=e.cargo_bonus?`+${e.cargo_bonus} к трюму`:e.jump_percent?`−${e.jump_percent}% времени перехода`:e.scan_percent?`−${e.scan_percent}% времени сканирования`:e.extractor?`Добыча · +${e.yield_bonus} к партии`:e.scoop_rate?`+${e.scoop_rate} топлива за цикл`:"";
        const noSpace=item.size+(e.cargo_bonus??0)-d.free(s);
        const reason=!d.dock(s)?"Требуется стыковка":s.job?"Дождитесь завершения операции":
          m.installed&&noSpace>0?`Для снятия нужно ещё ${N(noSpace)} ед. в трюме`:
          !m.installed&&hull.slots+item.size>hull.module_limit?"Не хватает бюджета оснащения":"";
        return [X(item.name),`${X(item.rating)} · ${N(item.size)}`,X(effect),
          `<div class="inline">${btn(m.installed?"Снять":"Установить","fit",`data-id="${s.id}" data-index="${i}"`,reason)}
          ${m.installed?"":btn("Продать","sell-module",`data-id="${s.id}" data-index="${i}"`,!d.dock(s)?"Требуется стыковка":"")}</div>
          ${reason?`<p class="hint">${X(reason)} ${m.installed&&noSpace>0?open("cargo",s.id,"Открыть трюм"):""}</p>`:""}`];
      })))+section("Каталог оборудования",
        form("buy-module",field("Модуль",select("module",[...W.equipment.values()].map(m=>[m.id,`${m.name} ${m.rating} · ${N(m.price)} кр.`])))+
          submit("Купить в трюм",d.dock(s)!==W.portKey(W.data.ports[0],"station")?"Доступно в стартовом порту":""),`data-ship="${s.id}"`));
    const blocked=s.job?.moving||s.position_mode==="parked"?"Корабль недоступен":s.fuel>=hull.fuel?"Бак полон":!(s.cargo.agni>0)?"Нет водорода в трюме":"";
    const locationKey=location?W.portKey(s.star,location.id):"";
    const related=[open("system",s.star,starName(s.star)),
      location?open(W.portIndex.has(locationKey)?"station":"site",locationKey,location.name):""];
    const scoopBlocked=d.busy(s)?"Дождитесь окончания операции":d.dock(s)?"Сначала отстыкуйтесь":
      s.fuel>=hull.fuel?"Бак полон":s.scoopReady>d.state.seconds?`Следующий цикл через ${s.scoopReady-d.state.seconds} с`:"";
    const actionRow=`<div class="inline actions">${open("route",s.id,"Маршрут")}${open("cargo",s.id,"Трюм и склады")}${open("tasks",s.id,"Операции")}${s.visited?open("planet",s.id,"Поверхность"):""}</div>`;
    return tabNav+`<div class="ship-overview"><figure><img src="assets/${X(hull.model)}" alt="${X(hull.name)}"><figcaption>${X(hull.name)} · ${X(hull.role)}</figcaption></figure>
      <div class="telemetry"><div class="inline"><strong>${X(s.name)} · #${s.id}</strong>${badge(state(s),s.job?"active":"")}</div>
      ${meter("Топливо",s.fuel,hull.fuel,s.fuel<hull.jump_fuel?"danger":"")}
      ${meter("Занято в трюме",d.used(s),hull.cargo)}
      <p class="hint">Свободно ${N(d.free(s))} ед.</p>
      <div class="inline">${btn("Заправить из трюма","refuel",`data-id="${s.id}"`,blocked)}<span class="hint">1 водород → до 5 топлива</span></div>
      ${hull.scoop?`<div class="inline">${btn("Собрать звёздный ветер","scoop",`data-id="${s.id}"`,scoopBlocked)}<span class="hint">До ${N(hull.scoop)} топлива за 10 с</span></div>`:""}
      ${s.reservedFuel?`<p>Зарезервировано в баке · ${N(s.reservedFuel)}</p>`:""}
      ${s.fuel<hull.jump_fuel?btn("Вызвать спасение","rescue",`data-id="${s.id}"`,d.busy(s)?"Корабль занят":!d.rescueTarget(s)?"В этой части карты нет порта":""):""}
      </div></div>`+
      `<div class="inline related">${related.join("")}</div>`+actionRow+
      (s.job?section("Текущая операция",job(app,s)):"")+
      section("Имя корабля",form("rename",field("Название",`<input name="name" maxlength="40" required value="${X(s.name)}">`)+submit("Переименовать"),`data-ship="${s.id}"`));
  }

  function job(app,s) {
    const job=s.job;
    if(!job)return empty("Текущих операций нет");
    const left=Math.max(0,job.until-app.demo.state.seconds);
    let text="";
    if(job.type==="route")text=`${starName(s.star)} → ${starName(job.to)} · осталось переходов ${job.path.length-1-job.index}`;
    if(job.type==="move")text=`Цель · ${point(s.star,job.target)?.name??job.target}`;
    if(job.type==="mine")text=`${resource(job.resource)} ×${job.qty} · завершение к следующему тику`;
    if(job.type==="scan")text=`${starName(job.star)} · объектов ${app.demo.state.scanned[job.star]??0}/${job.total}`;
    const action=job.type==="route"?btn("Отменить остаток","cancel-route",`data-id="${s.id}"`):
      job.type==="mine"?btn("Остановить добычу","stop-mine",`data-id="${s.id}"`):
      job.type==="scan"?btn("Приостановить","scan-pause",`data-id="${s.id}"`):"";
    return `<div class="job"><div>${badge(state(s),"active")} <b>${X(text)}</b><p class="hint">Следующая фаза через ${N(left)} с</p></div>${action}</div>`;
  }

  function routePanel(app,s) {
    const draft=app.draft(s.id), selected=app.focusStar, d=app.demo;
    const path=draft.length?app.routePreview(s):null;
    const disabled=s.job?"Дождитесь окончания текущего действия":s.position_mode==="parked"?"Вернитесь с поверхности":"";
    const ordered=draft.map((id,i)=>`<li><span>${X(starName(id))}</span><div class="inline">
      ${btn("↑","shift-point",`data-ship="${s.id}" data-index="${i}" data-delta="-1" aria-label="Поднять точку ${i+1}"`,i===0?"Первая точка":"")}
      ${btn("↓","shift-point",`data-ship="${s.id}" data-index="${i}" data-delta="1" aria-label="Опустить точку ${i+1}"`,i===draft.length-1?"Последняя точка":"")}
      ${btn("Убрать","remove-point",`data-ship="${s.id}" data-index="${i}"`)}</div></li>`).join("");
    return `<p class="hint">${s.job?.type==="route"?"Текущая позиция":"Отправление"} · ${X(starName(s.star))} · Бак ${N(s.fuel)} / ${N(d.specs(s).fuel)}</p>`+
      (s.job?.type==="route"?"":searchSystems(app,"route",s.id))+
      (s.job?.type==="route"?"":`<div class="inline related">${btn(`Добавить ${starName(selected)}`,"add-point",`data-ship="${s.id}" data-star="${selected}"`,draft.length>=20?"Предел 20 точек":draft.at(-1)===selected||!draft.length&&s.star===selected?"Точка совпадает с текущей":"")}${btn("Очистить","clear-route",`data-ship="${s.id}"`,draft.length?"":"Нет точек")}</div>`)+
      (draft.length?`<ol class="points">${ordered}</ol>`:"")+
      (path?.route?`<ol class="itinerary">${path.route.map(id=>`<li>${X(starName(id))}</li>`).join("")}</ol>
        <div class="inline telemetry-line"><strong>${N(path.route.length-1)} переходов</strong><strong>${N(path.seconds)} с</strong><strong>${N(path.fuel)} топлива</strong>
        ${badge(path.fuel>s.fuel?"Недостаточно топлива":`К прибытию · ${N(s.fuel-path.fuel)} топлива`,path.fuel>s.fuel?"danger":"")}</div>`:path?empty(path.error):s.job?.type==="route"?"":empty("Выберите систему на карте или в поиске, затем добавьте её к маршруту."))+
      `<div class="inline">${btn("Запустить перелёт","launch",`data-id="${s.id}" class="primary"`,disabled||(!path?.route?"Нет маршрута":path.fuel>s.fuel?"Недостаточно топлива":path.route.length<2?"Корабль уже здесь":""))}
      ${btn("Начать исследование","scan",`data-id="${s.id}"`,disabled|| (d.state.known.has(s.star)?"Система уже исследована":""))}</div>`+section("Исполнение",job(app,s));
  }

  function searchSystems(app,target,ship=app.ship.id) {
    const list=app.systemMatches();
    return `<div class="search-systems">${form("system-search",field("Найти систему",text("search",app.search,"Имя или номер системы"))+submit("Найти"),`data-target="${target}" data-ship="${ship}"`)}
      <div class="system-results" aria-label="${app.search?"Результаты поиска":"Ближайшие системы и закладки"}">${list.map(star=>btn(star.name,"focus-system",`data-id="${star.id}" data-target="${target}" data-ship="${ship}" class="${app.focusStar===star.id?"selected":""}"`)).join("")||empty("Системы не найдены")}</div></div>`;
  }

  function systemPanel(app,id) {
    const star=W.stars.get(+id),known=app.demo.state.known.has(star.id),objects=app.demo.visible(star.id);
    const own=app.demo.state.ships.filter(s=>s.star===star.id).map(s=>btn(s.name,"ship",`data-id="${s.id}"`));
    const angle=value=>Number(value.toFixed(2)).toLocaleString("ru");
    return objectHero(AstraArt.star(star),"Звезда класса "+star.class,
      badge(known?"Исследована":"Сведения частичные",known?"active":"")+
      `<p>Масса ${angle(star.mass)} M☉<br>Светимость ${angle(star.luminosity)} L☉</p>`)+
      `<div class="inline actions">${btn("Карта системы","system-map",`data-id="${star.id}"`)}
      ${btn("Точка маршрута","add-point",`data-star="${star.id}" data-ship="${app.ship.id}" data-open-route="1"`,
          app.ship.star===star.id&&!app.draft(app.ship.id).length?"Корабль уже в этой системе":"")}
      ${btn(app.demo.state.bookmarks.includes(star.id)?"Убрать закладку":"В закладки","bookmark",`data-id="${star.id}"`)}</div>`+
      (own.length?section("Корабли в системе",`<div class="inline">${own.join("")}</div>`):"")+
      section("Заметка",form("system-note",field("Личная заметка",text("note",dNote(app,star.id)))+submit("Сохранить"),`data-star="${star.id}"`))+
      section("Доступные объекты",table(["Объект","Тип","Орбита"],objects.slice().sort((a,b)=>a.orbit-b.orbit).map(s=>[
        open(s.kind==="Орбитальная станция"?"station":"site",W.portKey(star.id,s.id),s.name),
        X(s.kind),`${angle(s.orbit)} а.е.`,
      ])));
  }

  const dNote=(app,id)=>app.demo.state.notes[id]??"";

  function objectHero(file,title,detail) {
    return `<div class="object-hero"><figure><img src="assets/${X(file)}" alt=""></figure>
      <div><strong>${X(title)}</strong>${detail}</div></div>`;
  }

  function sitePanel(app,star,obj) {
    const d=app.demo,s=app.ship,site=point(star,obj);
    if(!site||!d.visible(star).some(item=>item.id===site.id))return empty("Объект ещё не открыт");
    const reason=s.star!==star?"Корабль находится в другой системе":d.busy(s)?"Корабль занят":s.fuel<1?"Недостаточно топлива":"";
    const onSite=s.star===star&&s.object===obj&&["approach","orbit"].includes(s.position_mode);
    const surface=star===W.data.surface.star&&obj===W.data.surface.site;
    const selectedSector=d.state.projects[0]?.sector;
    const resourcesTable=!site.resources?.length?empty("Для объекта нет ресурсов в каталоге"):table(["Ресурс","Остаток квоты","Партия","Действие"],site.resources.map(id=>{
      const remaining=d.quota({...s,star},site,id).remaining,qty=d.yieldFor({...s,star},site,id);
      const unavailable=!onSite?"Приблизьтесь к объекту":d.busy(s)?"Корабль занят":!d.state.known.has(star)?"Завершите исследование":!qty?"Нет совместимого добытчика":d.free(s)<qty?"Трюм заполнен":remaining<1?"Квота исчерпана":"";
      return [X(resource(id)),N(remaining),N(qty),btn("Добывать","mine",`data-star="${star}" data-id="${X(obj)}" data-resource="${id}"`,unavailable)];
    }));
    return objectHero(AstraArt.site(site),site.kind,`<p>Орбита ${N(site.orbit.toFixed(2))} а.е.</p>${site.quality?badge(site.quality):""}`)+`<p class="action-owner">Корабль для действий · ${X(s.name)}</p>
      <div class="inline actions">${open("system",star,"Назад к системе")}
      ${btn("Сблизиться","move",`data-star="${star}" data-id="${X(obj)}" data-mode="approach"`,reason||(onSite?"Корабль уже рядом":""))}
      ${site.details?btn("На орбиту","move",`data-star="${star}" data-id="${X(obj)}" data-mode="orbit"`,reason||(onSite&&s.position_mode==="orbit"?"Корабль уже на орбите":"")):""}
      ${surface?btn("Высадиться","land",`data-sector="${selectedSector}" class="primary"`,!onSite||s.position_mode!=="orbit"?"Выйдите на орбиту":""):""}</div>`+
      (site.details?section("Данные планеты",table(["Параметр","Значение"],[["Масса",N(site.details.mass)],["Гравитация",N(site.details.gravity)],["Температура",`${N(site.details.temperature)} K`]])):"")+
      (surface?section("Посадочная площадка",`<p>Сектор ${selectedSector} · ${X(d.state.projects[0]?.stage)}</p>`):"")+
      section("Месторождение",open("guide","mining","О добыче")+resourcesTable+(s.job?.type==="mine"&&s.job.target===obj?job(app,s):""));
  }

  function stationPanel(app,port) {
    const d=app.demo,s=app.ship,m=d.market(port.key),docked=d.dock(s)===port.key;
    const reason=s.star!==port.star?"Корабль находится в другой системе":d.busy(s)?"Корабль занят":s.fuel<1?"Недостаточно топлива":"";
    return objectHero(AstraArt.site({kind:"Орбитальная станция"}),port.profile,
      badge(docked?"Корабль состыкован":s.star===port.star&&s.job?.target===port.object?"Выполняется стыковка":"Просмотр станции",docked?"active":""))+
      `<p class="action-owner">Корабль для действий · ${X(s.name)}</p>
     <div class="inline actions">${open("system",port.star,starName(port.star))}
     ${btn("Пристыковаться","move",`data-star="${port.star}" data-id="${X(port.object)}" data-mode="docked" class="primary"`,docked?"Уже состыкован":reason)}
     ${open("market",port.key,"Станционный рынок")}${open("cargo",s.id,"Трюм и склады")}</div>`+
     section("Ассортимент",table(["Ресурс","Остаток","Купить","Продать"],m.offers.map(o=>[X(resource(o.resource)),N(o.stock),N(o.buy)+" кр.",N(o.sell)+" кр."])))+
     (port.yard.length?section("Верфь",table(["Корпус","Стаж","Цена","Доступно",""],port.yard.map(id=>{
       const h=W.hulls.get(id);
       return [X(h.name),N(h.required_level),N(W.hullPrice(id,port.key))+" кр.",N(m.yard[id]),
         btn("Купить корпус","hull",`data-id="${id}" data-key="${X(port.key)}"`,!docked||!m.yard[id]?"Требуется стыковка и доступный корпус":d.state.level<h.required_level?"Недостаточно стажа":d.state.credits<W.hullPrice(id,port.key)?"Недостаточно кредитов":"")];
     }))):"");
  }

  function marketPanel(app,k) {
    const d=app.demo,s=app.ship,m=d.market(k),port=W.portIndex.get(k);
    const dock=d.dock(s)===k, remote=dock?"":"Состыкуйтесь с этим портом";
    const choices=W.data.ports.map(id=>W.portIndex.get(W.portKey(id,"station"))).filter(Boolean);
    if(!choices.some(item=>item.key===k))choices.push(port);
    const head=(remote?`<p class="restriction">Для покупки пристыкуйтесь к «${X(port.name)}». ${open("station",k,"Показать станцию")}</p>`:"")+form("choose-port",field("Станция",select("key",choices.map(p=>[p.key,`${p.name} · ${p.profile}`]),k))+submit("Открыть"))+
      `<div class="inline related">${open("station",k,"Станция")}${open("cargo",s.id,"Трюм · "+s.name)}${badge(dock?"Сделки через трюм":"Удалён: можно забронировать",dock?"active":"")}</div>`;
    const rows=m.offers.map(o=>[X(resource(o.resource)),N(o.stock),`${N(o.buy)} / ${N(o.sell)} кр.`,
      form("trade",count(10000,app.ui.tradeQty?.key===k&&app.ui.tradeQty.resource===o.resource?app.ui.tradeQty.qty:1)+`<button name="intent" value="buy" ${remote?"disabled":""} title="${X(remote)}">Купить</button><button name="intent" value="sell" ${remote?"disabled":""} title="${X(remote)}">Продать</button><button name="intent" value="reserve">Резерв</button>`,`data-key="${X(k)}" data-resource="${o.resource}"`)]);
    const reservations=d.state.reservations.map(order=>[X(W.portIndex.get(order.key).name),`${X(resource(order.resource))} ×${order.qty}`,N(order.cost)+" кр.",
      order.status==="reserved"?`<div class="inline">${btn("Получить","reservation",`data-id="${order.id}" data-intent="collect"`,d.dock(s)===order.key?"":"Нужна стыковка")}${btn("Отменить","reservation",`data-id="${order.id}" data-intent="cancel"`)}</div>`:
      X(({collected:"Получено",cancelled:"Отменено",expired:"Истекло"})[order.status])]);
    const listings=d.state.listings.filter(o=>o.key===k&&o.quantity>0).map(o=>[X(o.owner),X(resource(o.resource)),N(o.quantity),N(o.price)+" кр.",
      d.isOwn(o)?btn("Снять","listing-cancel",`data-id="${o.id}"`):form("listing",count(o.quantity)+submit("Купить на склад"),`data-id="${o.id}"`)]);
    const deposit=Object.entries(d.stock("personal",k)).filter(([,qty])=>qty>0);
    const price=field("Цена, кр.",`<input name="price" type="number" min="1" max="1000000" value="10" required>`);
    const post=deposit.length?form("listing-publish",field("Со склада",select("resource",deposit.map(([id,qty])=>[id,`${resource(id)} · ${qty}`])))+count()+price+submit("Выставить товар",remote),`data-key="${X(k)}"`):empty("Чтобы выставить товар, сначала положите его на персональный склад этой станции");
    const research=d.state.dataOffers.filter(o=>o.key===k).map(o=>{
      const newCount=o.systems.filter(id=>!d.state.known.has(id)).length;
      return [X(o.owner),N(o.region),N(o.systems.length),N(newCount),N(o.price)+" кр.",
        d.isOwn(o)?btn("Снять","data-remove",`data-id="${o.id}"`):
          btn("Купить данные","data-buy",`data-id="${o.id}"`,remote||(newCount?"":"Все сведения уже известны"))];
    });
    const regions=d.surveyedRegions();
    const researchPost=regions.length?form("data-publish",field("Регион собственных исследований",select("region",regions.map(id=>[id,"Регион "+id])))+price+submit("Выставить данные",remote),`data-key="${X(k)}"`):"";
    return head+open("delivery","","Договоры доставки")+section("Предложения станции",open("guide","market","Условия торговли")+table(["Ресурс","Запас","Цена куп. / прод.","Операция"],rows))+
      section("Другие пилоты",`<p class="hint">Покупка поступает на ваш персональный склад на станции продавца.</p>`+
        (listings.length?table(["Продавец","Ресурс","Остаток","Цена",""],listings):empty("Нет предложений в этом порту"))+post)+
      section("Данные исследований",(research.length?table(["Продавец","Регион","Системы","Новые","Цена",""],research):empty("Нет предложений данных в этом порту"))+researchPost)+
      section("Резервы",reservations.length?table(["Станция","Партия","Стоимость","Статус / действие"],reservations):empty("Броней пока нет"));
  }

  function cargoPanel(app,s) {
    const d=app.demo, dock=d.dock(s), key=app.warehouseKey||dock||W.portKey(W.data.ports[0],"station");
    const kind=app.warehouseKind, stock=d.stock(kind,key);
    const choices=W.data.ports.map(id=>W.portIndex.get(W.portKey(id,"station"))).filter(Boolean);
    const p=W.portIndex.get(key);
    if(p&&!choices.some(item=>item.key===key))choices.push(p);
    const source=[...new Set([...Object.keys(s.cargo),...Object.keys(stock)])].filter(id=>(s.cargo[id]??0)>0||(stock[id]??0)>0);
    const unavailable=dock!==key?"Для переноса состыкуйтесь с этой станцией":kind==="corporate"&&!d.state.companyStorage?"Нет доступа к корпоративному складу":"";
    const batch=source.length>1?section("Пакетный перенос",form("transfer-batch",source.map(id=>field(resource(id),`<input name="item-${X(id)}" type="number" min="0" value="0">`)).join("")+
      field("Направление",select("direction",[["store","Трюм → склад"],["take","Склад → трюм"]]))+submit("Переместить всё",unavailable),
      `data-ship="${s.id}" data-key="${X(key)}" data-kind="${X(kind)}"`)):"";
    const history=section("Журнал переносов",d.state.logistics.length?table(["Время, с","Корабль","Груз","Направление"],d.state.logistics.slice(0,20).map(row=>[
      N(row.at),X(row.ship),row.items.map(({id,qty})=>X(resource(id))+" ×"+N(qty)).join(", "),
      row.direction==="store"?"В склад":"На корабль"
    ])):empty("Переносов пока нет"));
    return section("Трюм",meter("Занято",d.used(s),d.specs(s).cargo)+`<p class="hint">Свободно ${N(d.free(s))} ед. · зарезервировано ${N(s.job?.type==="mine"?s.job.qty:0)} ед.</p>`+cargoTable(s.cargo))+
      section("Склады",form("warehouse",
        field("Станция",select("key",choices.map(item=>[item.key,item.name]),key))+
        field("Склад",select("kind",[["personal","Персональный"],["corporate","Корпоративный"]],kind))+submit("Показать"))+
        (kind==="corporate"&&!d.state.companyStorage?empty("У пилота нет доступа к корпоративному складу"):cargoTable(stock))+
        (unavailable?`<p class="hint">${X(unavailable)}</p>`:"")+
        (source.length?form("transfer",field("Ресурс",select("resource",source.map(id=>[id,resource(id)])))+count()+
          field("Направление",select("direction",[["store","Трюм → склад"],["take","Склад → трюм"]]))+submit("Переместить",unavailable),
          `data-ship="${s.id}" data-key="${X(key)}" data-kind="${X(kind)}"`):"")+
        open("station",key,"Перейти к станции"))+batch+history;
  }

  function tasksPanel(app,s) {
    const d=app.demo,site=d.visible(s.star).find(o=>o.id==="asteroids")??d.visible(s.star).find(o=>o.resources?.length);
    const choices=W.data.ports.map(id=>W.portIndex.get(W.portKey(id,"station"))).filter(Boolean);
    const active=d.state.ships.filter(x=>x.job||x.task||x.queue.length).map(x=>{
      const attr=`data-id="${x.id}"`;
      return `<div class="operation"><div class="inline">${open("ship",x.id,x.name)}${badge(x.task?.phase||state(x),"active")}</div>${x.job?job(app,x):""}`+
        [x.task,...x.queue].filter(Boolean).map(t=>{
          const detail=`${attr} data-task="${t.id}"`;
          const controls=t.status==="running"?btn("Пауза","task-action",`${detail} data-intent="pause"`):
            t.status==="paused"?btn("Продолжить","task-action",`${detail} data-intent="resume"`):"";
          return `<p>${X(resource(t.resource))} · ${N(t.progress)} / ${N(t.quantity)} ед. · ${X(t.phase)}</p>
            ${t.reason?`<p class="restriction">${X(t.reason)} · ${open("ship",x.id,"Проверить корабль")} ${open("cargo",x.id,"Открыть трюм")}</p>`:""}
            <div class="inline">${controls}${t===x.task?"":btn("Выше","task-action",`${detail} data-intent="raise"`)+btn("Ниже","task-action",`${detail} data-intent="lower"`)+btn("Активировать","task-action",`${detail} data-intent="activate"`)}
            ${btn("Отменить задачу","task-action",`${detail} data-intent="cancel"`)}</div>`;
        }).join("")+"</div>";
    });
    return section("Флот · текущие операции",active.length?active.join(""):empty("Активных операций нет"))+
      section(`Планировщик · ${s.name}`,
        (site&&site.resources.length?form("plan-mine",field("Месторождение",select("target",[[site.id,site.name]]))+
          field("Добываемый ресурс",select("resource",site.resources.map(id=>[id,resource(id)])))+count(100000,30)+submit("Поставить добычу в очередь"),`data-ship="${s.id}"`):"")+
          form("plan-haul",field("Откуда",select("from",choices.map(p=>[p.key,p.name])))+
          field("Куда",select("to",choices.map(p=>[p.key,p.name]),choices[1]?.key))+
          field("Ресурс",select("resource",[...W.resources.values()].filter(r=>r.price>0).map(r=>[r.id,r.name]),"iron"))+count()+
          submit("Поставить перевозку в очередь"),`data-ship="${s.id}"`))+
      section("История задач",d.state.taskHistory.length?table(["Корабль","Ресурс","Выполнено","Статус"],d.state.taskHistory.slice(0,20).map(t=>[X(t.ship),X(resource(t.resource)),N(t.progress)+" ед.",t.status==="done"?"Завершено":"Отменено"])):empty("Завершённых задач нет"))+
      section("Исследование",s.pausedScan?
        `<p>${X(starName(s.pausedScan.star))} · Приостановлено</p>`+btn("Продолжить исследование","scan",`data-id="${s.id}"`,s.star!==s.pausedScan.star?"Вернитесь в систему исследования":s.job?"Дождитесь завершения операции":""):
        btn("Сканировать текущую систему","scan",`data-id="${s.id}"`,d.state.known.has(s.star)?"Система уже исследована":s.job?"Дождитесь завершения операции":""));
  }

  function profilePanel(app) {
    const g=app.demo.state;
    return `<dl class="facts"><div><dt>Пилот</dt><dd>${X(app.account.name)}</dd></div><div><dt>Стаж</dt><dd>${N(g.level)}</dd></div><div><dt>Опыт</dt><dd>${N(g.xp)} / ${N(g.level*100)}</dd></div><div><dt>Баланс</dt><dd>${N(g.credits)} кр.</dd></div><div><dt>Корпорация</dt><dd>${X(g.company)}</dd></div><div><dt>Исследовано</dt><dd>${N(g.known.size)} систем</dd></div></dl>`+
      `<div class="inline actions">${btn(`Повысить стаж · ${N(g.level*100)} кр.`,"upgrade","",g.xp<g.level*100||g.credits<g.level*100?"Недостаточно опыта или кредитов":"")}</div>`+
      section("Известные системы",`<div class="inline">${[...g.known].map(id=>open("system",id,starName(id))).join("")}</div>`)+
      section("Финансовая история",g.ledger.length?table(["Время, с","Операция","Сумма","Баланс"],g.ledger.map(row=>[
        N(row.at),X(row.description),(row.amount>0?"+":"")+N(row.amount)+" кр.",N(row.balance)+" кр."
      ])):empty("Финансовых операций ещё нет"));
  }

  function globalPanel(app) {
    const g=app.demo.state;
    return section("Журнал пилота",btn("Отметить прочитанным","read-all")+
      `<ol class="events">${g.notifications.slice(0,35).map(x=>`<li><time>${N(x.at)} с</time>
        ${btn((x.unread?"Новое · ":"")+x.text,"note-read",`data-id="${x.id}"`)}${btn("Удалить","note-delete",`data-id="${x.id}" aria-label="Удалить уведомление"`)}</li>`).join("")}</ol>`);
  }

  function mapFrame(mode) {
    const label=mode==="galaxy"?"Галактическая карта":mode==="system"?"Карта системы":"Поверхность";
    return `<div class="map-frame" data-map="${mode}"><canvas tabindex="0" aria-label="${label}"></canvas>
      <div class="map-label">${label}</div>${mode==="galaxy"?`<div class="map-buttons"><button type="button" data-map-plus aria-label="Увеличить">+</button><button type="button" data-map-minus aria-label="Уменьшить">−</button><button type="button" data-map-center aria-label="Центрировать на системе">◎</button><button type="button" data-map-reset aria-label="Общий вид">↺</button></div>`:""}</div>`;
  }

  function surfacePanel(app,s) {
    if(s.position_mode!=="parked"||!s.visited)return empty("Пилот находится на корабле");
    const v=s.visited,near=v.sector===v.pad&&Math.hypot(v.x-.5,v.y-.5)<=.15;
    const shipAttr=`data-id="${s.id}"`;
    const destination=v.sector===v.pad?W.neighborSector:v.pad;
    const options=Object.entries(AstraBuildings).map(([key,item])=>[key,item.group+" · "+item.name]);
    return `<div class="inline telemetry-line">${badge("Посадка завершена","active")}<b>Сектор ${v.sector}</b>
      <span>Корабль «${X(s.name)}» закреплён за визитом</span></div>`+
      `<div class="inline actions">${open("comms","","Связь на поверхности")}<span class="hint">Движение · щелчок по земле или клавиши со стрелками</span></div>`+
      form("surface-catalog",field("Постройка",select("kind",options,app.ui.buildKind||"floor"))+submit("Предпросмотр"))+
      `<div class="inline actions">${btn("Ходить","surface-mode",`data-mode="walk" aria-pressed="${app.surfaceMode==="walk"}"`)}
      ${btn("Строить","surface-mode",`data-mode="build" aria-pressed="${app.surfaceMode==="build"}"`)}
      ${btn("Поворот · "+(app.ui.buildRotation??0)*90+"°","surface-turn")}
      ${btn("Удалить свою постройку","surface-mode",`data-mode="remove" aria-pressed="${app.surfaceMode==="remove"}"`)}
      ${btn("Вернуться на корабль","return",shipAttr,!near?"Подойдите к посадочной площадке":"")}
      ${btn("Восстановить визит","surface-recover",shipAttr)}</div>`+
      (v.pending!=null?`<div class="inline">Перейти в сектор ${v.pending}
        ${btn("Подтвердить переход","surface-transition",`${shipAttr} data-intent="confirm"`)}
        ${btn("Остаться","surface-transition",`${shipAttr} data-intent="cancel"`)}</div>`:
        `<div class="inline">${btn("К сектору "+destination,"surface-transition",`${shipAttr} data-intent="prepare" data-sector="${destination}"`)}
        ${near?"":'<p class="restriction">Для обычного возвращения подойдите к площадке в секторе посадки.</p>'}</div>`)+
      `<section data-surface-ship="${s.id}">${mapFrame("planet")}</section>`;
  }

  function descriptor(app,ref) {
    const [type,id]=ref.split(":");
    if(["ship","route","cargo","tasks","planet"].includes(type)&&id&&!app.demo.ship(+id))
      return ["Корабль недоступен",app.account.name,empty("Вернитесь к флоту и выберите другой корабль")];
    const s=app.demo.ship(+id)??app.ship;
    const [star,obj]=(id??"").split("/");
    const extra=globalThis.AstraModules?.descriptor(app,type,id);
    if(extra)return extra;
    switch(type){
      case "ship":return [`${s.name} · #${s.id}`,`${W.hulls.get(s.type).name} · ${starName(s.star)}`,shipPanel(app,s,app.shipTabs[s.id]??"overview")];
      case "system":{const system=+id||app.focusStar;return [starName(system),`Система №${system}`,systemPanel(app,system)];}
      case "site":{const node=point(+star,obj);return [node?.name??"Объект",starName(+star),sitePanel(app,+star,obj)];}
      case "station":{const port=W.portIndex.get(id);return port?[port.name,starName(port.star),stationPanel(app,port)]:["Станция","",empty("Станция недоступна")];}
      case "route":return ["Маршрут",`${s.name} · #${s.id}`,routePanel(app,s)];
      case "cargo":return ["Трюм и склады",`${s.name} · #${s.id}`,cargoPanel(app,s)];
      case "market":{const k=W.portIndex.has(id)?id:app.defaultPort();return ["Рынок",W.portIndex.get(k).name,marketPanel(app,k)];}
      case "tasks":return ["Операции",`Планировщик · ${s.name}`,tasksPanel(app,s)];
      case "profile":return ["Профиль и финансы",app.account.name,profilePanel(app)];
      case "global":return ["Связь и события","Локальная сессия",globalPanel(app)];
      case "planet":return ["Поверхность",`${s.name} · #${s.id}`,surfacePanel(app,s)];
      default:return ["Инструменты","",empty("Выберите объект или инструмент")];
    }
  }

  function panel(app,ref,extra="") {
    const [title,subtitle,content]=descriptor(app,ref),[type]=ref.split(":");
    return `<article class="inspector" data-ref="${X(ref)}"><header><span class="panel-icon">${icon[type]??"✦"}</span>
      <div><h2>${X(title)}</h2><p>${X(subtitle)}</p></div>${extra}</header><div class="inspect-body">${content}</div></article>`;
  }
  globalThis.AstraViews={X,N,key,names,icon,starName,resource,btn,open,submit,form,field,text,select,empty,table,section,state,badge,job,fleet,meter,searchSystems,mapFrame,descriptor,panel,pAttrs};
})();
