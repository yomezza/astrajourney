import { resources, ships, equipment, systems, marketTabs, marketOrders, deliveries } from "./demo-data.js";
import { btn, go, iconBtn, glyph, fmt, esc, credits, signed, label, panel, table, item, empty, meter, thumb, facts, tabs, select, numberField, input, form } from "./demo-ui.js";
import { taskStatus } from "./demo-map.js";

const resourceOptions = Object.entries(resources).map(([k,v])=>[k,v.name]);
const resItem = (key) => item(resources[key].name,resources[key].type,resources[key].icon,resources[key].tone);
export const depotOptions = [["cargo","Трюм корабля"],["personal","Личный склад"],["company","Корпоративный склад"]];
const padLabel = c => c.docked ? "Состыкован" : c.s.travel ? "В полёте" : "На орбите";

export function shipView(c) {
  const vessel=c.spec;
  const currentPlace = c.object(c.ship.location)?.name ?? c.pilotSystem.name;
  return `<div class="page-grid">
    ${panel(vessel.name,`<div class="module-art">${thumb(vessel.asset,"Голограмма "+vessel.name,"ship-art")}</div>
    <div class="section-body">${label(vessel.role,"cyan")} ${label(padLabel(c),c.docked?"green":"amber")}
    ${facts([["Расположение",currentPlace],["Система",c.pilotSystem.name],["Установлено модулей",c.ship.modules.length]])}
    <div class="action-row">${btn(c.docked?"Отстыковаться":"Стыковаться","dock",c.ship.location,{icon:"station",disabled:!!c.s.travel||c.object(c.ship.location)?.kind!=="station"})}
      ${btn("Заправить","refuel","",{icon:"bolt",disabled:c.ship.fuel===vessel.fuel||(!c.docked&&!c.ship.cargo.fuel)})}
      ${go("Оснащение","outfitting",{icon:"tool",cls:"primary"})}</div></div>`,{icon:"ship"})}
    <div class="panel-stack">${panel("Состояние корабля",`<div class="section-body">${meter("Топливо",c.ship.fuel,vessel.fuel)}${meter("Трюм",c.used,c.capacity,"cyan")}
      ${c.s.travel?`<p class="reading">Маршрут · ${esc(c.s.travel.name)}</p>${btn("Отменить маршрут","cancel-route","",{icon:"route"})}`:""}
      ${c.s.mining?`<p class="reading">Активный цикл добычи</p>${btn("Остановить добычу","stop-mining","",{icon:"pick"})}`:""}
      <div class="action-row">${go("Трюм","cargo",{icon:"cargo"})}${go("К карте системы","system",{icon:"orbit"})}</div>
    </div>`,{icon:"scan"})}
    ${panel("Мои корабли",`<div class="quick-list">${Object.entries(c.s.fleet).map(([id,fleet])=>`<div>${item(ships[id].name,ships[id].role,"ship","cyan")}${id===c.s.active?label("Активен","green"):btn("Выбрать","activate-ship",id,{disabled:!!c.s.travel||!!c.s.mining})}</div>`).join("")}</div>`,{icon:"cargo",extra:go("Верфи","shipyards",{cls:"text-btn"})})}</div></div>`;
}

export function cargoView(c) {
  const tab=c.ui.tabs.cargo;
  const sort=c.ui.tabs.cargoSort;
  const rows=Object.entries(c.ship.cargo).filter(([id,val])=>val>0&&(tab==="all"||tab===resources[id].type))
    .sort(([a,x],[b,y])=>sort==="quantity"?y-x:resources[a].name.localeCompare(resources[b].name,"ru"));
  const body=tab==="modules"?table("Модули в трюме",["Модуль","Назначение","Действие"],c.s.equipment.map(id=>[item(equipment[id].name,equipment[id].slot,"tool","cyan"),esc(equipment[id].bonus),go("Оснащение","outfitting")]),"Запасных модулей нет"):
    table("Грузовой манифест",["Ресурс","Количество","Действие"],rows.map(([id,n])=>[resItem(id),fmt(n)+" ед.",`<div class="action-row">${btn("Переместить","transfer-resource",id,{disabled:!c.docked})}${id==="fuel"?btn("Заправить","refuel","",{disabled:c.ship.fuel===c.spec.fuel}):""}</div>`]),"Нет ресурсов в этой категории");
  return `<div class="panel-stack">${panel("Трюм · "+c.spec.name,`<div class="section-body small-stack">${meter("Вместимость",c.used,c.capacity,"cyan")}
  <div class="toolbar">${tabs("cargo",[["all","Все категории"],["Руды","Руды"],["Лёд и газы","Лёд и газы"],["Топливо","Топливо"],["modules","Модули"]],tab,"Категория груза")}
  ${tabs("cargoSort",[["name","По названию"],["quantity","По количеству"]],sort,"Сортировка груза")}</div></div>${body}`,{icon:"cargo",extra:go("Логистика","logistics",{icon:"route"})})}</div>`;
}

export function outfittingView(c) {
  const used=c.ship.modules.reduce((n,id)=>n+equipment[id].size,0);
  return `<div class="page-grid">${panel("Установленные модули",`<div class="section-body">${meter("Оснащение",used,c.spec.modules,"cyan")}${!c.docked?'<p class="notice">Для работ с модулями требуется стыковка.</p>':""}</div>
  ${table("Установленные модули",["Модуль","Эффект","Размер",""],c.ship.modules.map(id=>[item(equipment[id].name,equipment[id].slot,"tool","cyan"),esc(equipment[id].bonus),equipment[id].size,btn("Снять","unequip",id,{disabled:!c.docked})]),"Свободные отсеки")}`,{icon:"tool"})}
  ${panel("Модули в трюме",`<div class="quick-list">${c.s.equipment.map(id=>`<div>${item(equipment[id].name,equipment[id].bonus,"tool","cyan")}${btn("Установить","equip",id,{disabled:!c.docked||used+equipment[id].size>c.spec.modules,title:used+equipment[id].size>c.spec.modules?"Мало свободного места":""})}</div>`).join("") || empty("Нет модулей в трюме")}</div>`,{icon:"cargo",extra:go("Купить","equipment-market",{cls:"text-btn"})})}</div>`;
}

export function stationsView(c) {
  const stations=systems.flatMap(system=>system.objects.filter(o=>o.kind==="station").map(o=>({...o,system})));
  const station=stations.find(o=>o.id===c.ui.station) || stations[0];
  const here=station.id===c.ship.location;
  const note=c.s.stationNotes[station.id];
  return `<div class="page-grid">${panel("Порты и станции",`<div class="select-list">${stations.map(o=>`<button class="select-card" data-action="station" data-value="${o.id}" aria-pressed="${station.id===o.id}">${item(c.s.stationNotes[o.id]?.name || o.name,o.system.name,"station","amber")}${o.id===c.ship.location?label(c.docked?"Состыкован":"На орбите","green"):""}</button>`).join("")}</div>`,{icon:"station"})}
  ${panel(note?.name || station.name,`${thumb(station.asset,"","object-hero")}<div class="section-body small-stack"><p>${esc(station.description)}</p>
     ${note?.text?`<p class="notice">${esc(note.text)}</p>`:""}
     <div class="action-row">${here?btn(c.docked?"Отстыковаться":"Стыковаться","dock",station.id,{icon:"station",cls:"primary"}):btn(station.system.id===c.ship.system?"Проложить маршрут":"Переход в систему","station-route",station.id,{icon:"route",cls:"primary",disabled:!!c.s.travel})}
     ${btn("Личная заметка","station-note",station.id,{icon:"book"})}</div>
     <div class="action-row">${go("Рынок","market",{icon:"market"})}${go("Логистика","logistics",{icon:"route"})}${go("Верфи","shipyards",{icon:"ship"})}</div>
  </div>`,{icon:"station"})}</div>`;
}

export function miningView(c) {
  const deposits=c.pilotSystem.objects.filter(o=>o.resource);
  const picked=deposits.filter(o=>c.ui.tabs.mining==="all"||c.remaining(o)>0);
  return `<div class="panel-stack">
    <div class="stat-grid">${panel("Месторождения",`<div class="stat">${deposits.length}<small>${esc(c.pilotSystem.name)}</small></div>`)}${panel("Свободный трюм",`<div class="stat">${fmt(c.capacity-c.used)} <span>ед.</span><small>${c.spec.name}</small></div>`)}${panel("Цикл добычи",`<div class="stat">${c.s.mining?"Идёт добыча":"Ожидание"}<small>${c.s.mining?esc(c.object(c.s.mining.object)?.name):"Выберите месторождение"}</small></div>`)}</div>
    ${panel("Месторождения системы",`<div class="section-body toolbar">${tabs("mining",[["all","Все"],["available","Есть запасы"]],c.ui.tabs.mining,"Фильтр месторождений")}
      ${c.s.mining?btn("Остановить добычу","stop-mining","",{icon:"pick",cls:"danger"}):""}</div>
    ${table("Добыча",["Объект","Ресурс","Доступно","Действие"],picked.map(o=>[item(o.name,o.type,o.kind==="belt"?"gem":"planet","amber"),esc(resources[o.resource].name),fmt(c.remaining(o))+" ед.",
      c.ship.location===o.id ? btn("Начать добычу","mine",o.id,{icon:"pick",cls:"primary",disabled:!!c.s.travel||!!c.s.mining||c.remaining(o)===0||c.used>=c.capacity}) :
      btn("К месторождению","route",o.id,{icon:"route",disabled:!!c.s.travel||!!c.s.mining})]),"В этой системе нет доступных месторождений")}`,{icon:"pick"})}</div>`;
}

export function tasksView(c) {
  const filter=c.ui.tabs.tasks;
  const queue=c.s.tasks.filter(t=>filter==="all"||t.status===filter);
  return `<div class="page-grid columns-wide">${panel("Очередь и выполнение",`<div class="section-body">${tabs("tasks",[["all","Все задачи"],["running","В работе"],["queued","В очереди"],["paused","На паузе"],["done","Завершены"]],filter,"Фильтр задач")}</div>
   <div class="select-list">${queue.map(t=>`<div class="task-entry">
    <div class="task-title">${item(t.name,`${ships[t.ship].name} · ${t.type} · ${t.target}`,"clock","amber")}${label(...taskStatus(t.status))}</div>
    <div class="action-row">${t.status==="running"?btn("Пауза","task-state",t.id+"|paused"):""}${["paused","queued"].includes(t.status)?btn(t.status==="queued"?"Запустить":"Продолжить","task-state",t.id+"|running",{icon:"clock"}):""}
    ${t.status==="running"?btn("Завершить","task-state",t.id+"|done",{icon:"check",cls:"primary"}):""}</div></div>`).join("") || empty("Задач в этом состоянии нет","clock")}</div>`,{icon:"clock"})}
   ${panel("Новая задача",`<div class="section-body">${form("task",input("title","Название","Например, доставить руду")+select("kind","Тип задачи",[["Добыча","Добыча"],["Перевозка","Перевозка между складами"],["Исследование","Исследование"]])+select("ship","Корабль",Object.keys(c.s.fleet).map(id=>[id,ships[id].name]),c.s.active)+select("target","Объект",c.pilotSystem.objects.filter(o=>o.kind!=="star").map(o=>[o.name,o.name])),"Добавить в очередь")}</div>`,{icon:"plus"})}</div>`;
}

export function logisticsView(c) {
  const depots=[["cargo",c.ship.cargo],["personal",c.s.warehouses.personal],["company",c.s.warehouses.company]];
  return `<div class="page-grid columns-wide">${panel("Грузы и склады",`<div class="section-body">${tabs("logistics",depotOptions,c.ui.tabs.logistics,"Выбор склада")}</div>
    ${table("Запасы",["Ресурс","Количество"],Object.entries(depots.find(([id])=>id===c.ui.tabs.logistics)[1]).filter(([,n])=>n>0).map(([id,n])=>[resItem(id),fmt(n)+" ед."]),"Здесь пока нет ресурсов")}`,{icon:"route"})}
    ${panel("Перемещение ресурса",`<div class="section-body">${c.docked?form("transfer",select("from","Откуда",depotOptions,c.ui.tabs.logistics)+select("to","Куда",depotOptions,c.ui.tabs.logistics==="cargo"?"personal":"cargo")+select("resource","Ресурс",resourceOptions)+numberField("quantity","Количество",10,1,10000),"Переместить"):`<p class="notice">Для переноса между трюмом и складом состыкуйтесь с портом.</p>${go("К станциям","stations",{icon:"station"})}`}</div>`,{icon:"cargo"})}</div>`;
}

export function marketView(c) {
  const tab=c.ui.tabs.market;
  const kind=marketTabs.find(([id])=>id===tab)[1];
  let body="";
  if (tab==="local"||tab==="global") {
    const multiplier=tab==="global"?1.2:1;
    body=table(kind,["Ресурс","Цена за ед.","В продаже","В трюме","Действие"],Object.entries(resources).filter(([id])=>c.ui.tabs.marketFilter==="all"||c.ui.tabs.marketFilter===resources[id].type)
      .map(([id,r])=>[resItem(id),credits(Math.ceil(r.price*multiplier)),fmt(c.s.stock[tab+"|"+id]??r.stock),fmt(c.ship.cargo[id]??0),`<div class="action-row">${btn("Купить","trade",tab+"|"+id+"|buy",{cls:"primary",disabled:!c.docked})}${btn("Продать","trade",tab+"|"+id+"|sell",{disabled:!c.docked||!c.ship.cargo[id]})}</div>`]));
  }
  if (tab==="orders") body=table(kind,["Предложение","Кто продаёт","Цена партии",""],marketOrders.map(o=>[resItem(o.resource),esc(o.seller),`${credits(o.price*o.quantity)} · ${o.quantity} ед.`,btn(c.s.orders.includes(o.id)?"Куплено":"Купить партию","buy-order",o.id,{cls:"primary",disabled:!c.docked||c.s.orders.includes(o.id)})]));
  if (tab==="data") body=table(kind,["Пакет","Источник","Цена",""],systems.filter(s=>s.id!=="helios").map((s,i)=>[item(s.name,s.region,"scan","cyan"),"Атлас Эдема",credits(260+i*120),btn(c.s.studied.some(x=>x.system===s.id&&x.status==="Изучено")?"В архиве":"Купить данные","buy-data",s.id,{cls:"primary",disabled:c.s.studied.some(x=>x.system===s.id&&x.status==="Изучено")})]));
  if (tab==="delivery") body=table(kind,["Контракт","Груз","Награда",""],deliveries.map(d=>[item(d.name,d.route,"route","cyan"),`${esc(resources[d.resource].name)} · ${d.quantity} ед.`,credits(d.reward),btn(c.s.deliveries.includes(d.id)?"В планировщике":"Принять заказ","delivery",d.id,{cls:"primary",disabled:c.s.deliveries.includes(d.id)})]));
  if (tab==="shipyards") body=`<div class="card-grid section-body">${Object.entries(ships).map(([id,v])=>`<article class="subcard">${thumb(v.asset,"","product-art")}<div><h3>${v.name}</h3><p>${v.role} · Трюм ${v.capacity} ед.</p><div class="action-row"><strong>${credits(v.price)}</strong>${btn(c.s.fleet[id]?"В ангаре":"Купить корабль","buy-ship",id,{cls:"primary",disabled:!c.docked||!!c.s.fleet[id]})}</div></div></article>`).join("")}</div>`;
  if (tab==="modules") body=table(kind,["Модуль","Эффект","Размер","Цена",""],Object.entries(equipment).map(([id,m])=>[item(m.name,m.slot,"tool","cyan"),esc(m.bonus),m.size,credits(m.price),btn("Купить модуль","buy-equipment",id,{cls:"primary",disabled:!c.docked||c.s.equipment.includes(id)||Object.values(c.s.fleet).some(v=>v.modules.includes(id))})]));
  return `<div class="panel-stack">${panel("Торговый терминал",`<div class="section-body small-stack">${tabs("market",marketTabs,tab,"Разделы рынка")}
    ${!c.docked?'<p class="notice">Для сделок с грузом, кораблями и оснащением нужна стыковка.</p>':""}
    ${tab==="local"||tab==="global"?tabs("marketFilter",[["all","Все ресурсы"],["Руды","Руды"],["Лёд и газы","Лёд и газы"],["Минералы","Минералы"],["Топливо","Топливо"]],c.ui.tabs.marketFilter,"Категория товара"):""}</div>${body}`,{icon:"market",extra:label(credits(c.s.balance),"amber")})}</div>`;
}

export function financeView(c) {
  const records = c.s.finance.filter(x=>c.ui.tabs.finance==="all"||(c.ui.tabs.finance==="in"?x.amount>0:x.amount<0));
  return `<div class="panel-stack"><div class="stat-grid">${panel("Баланс",`<div class="stat">${credits(c.s.balance)}</div>`)}${panel("Поступления",`<div class="stat positive">${credits(c.s.finance.filter(x=>x.amount>0).reduce((sum,x)=>sum+x.amount,0))}</div>`)}${panel("Расходы",`<div class="stat">${credits(-c.s.finance.filter(x=>x.amount<0).reduce((sum,x)=>sum+x.amount,0))}</div>`)}</div>
  ${panel("Операции по счёту",`<div class="section-body">${tabs("finance",[["all","Все"],["in","Поступления"],["out","Списания"]],c.ui.tabs.finance,"Фильтр операций")}</div>
  ${table("История финансов",["Дата","Операция","Изменение","Баланс"],records.map(x=>[esc(x.date),esc(x.name),`<strong class="${x.amount>0?"positive":"negative"}">${signed(x.amount)}</strong>`,credits(x.balance)]),"Нет операций по фильтру")}`,{icon:"wallet"})}</div>`;
}
