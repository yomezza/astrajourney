import { groups, modules, systems, resources, ships, equipment, marketOrders, deliveries, corporations, colonySectors, knowledge, initial } from "./demo-data.js";
import { btn, iconBtn, go, glyph, fmt, esc, credits, label, item, empty, input, area, numberField, select, form, facts } from "./demo-ui.js";
import { mapView } from "./demo-map.js";
import { shipView, cargoView, outfittingView, stationsView, miningView, tasksView, logisticsView, marketView, financeView, depotOptions } from "./demo-operations.js";
import { researchView, coloniesView, surfaceView, corporationsView, portalView, chatView, noticesView, ideasView, guideView, guideItems, profileView, settingsView, workspacesView } from "./demo-life.js";

const key = "astra-terminal-demo-v1";
const el = (id) => document.getElementById(id);
const modal = el("modal");
const screen = el("screen");
const freshUI = () => ({
  page:"system",system:"helios",object:"eos",galaxySelection:"helios",station:"junction",company:"academy",
  zoom:1,navigation:false,guideQuery:"",
  tabs:{cargo:"all",cargoSort:"name",mining:"all",tasks:"all",logistics:"cargo",market:"local",marketFilter:"all",
    finance:"all",research:"all",company:"overview",chat:"global",notices:"all",ideas:"community",guide:"all"}
});
let s = loadDemo();
let ui = freshUI();
let confirmAction;
let noticeTimer;
let activityTimer;

function loadDemo() {
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if (saved && ships[saved.active] && saved.fleet?.[saved.active]) return saved;
  } catch { /* Start with the demo seed if local storage is unavailable. */ }
  return structuredClone(initial);
}

const views = {
  system:mapView, galaxy:c=>mapView(c,true), ship:shipView, cargo:cargoView, outfitting:outfittingView, stations:stationsView,
  mining:miningView, tasks:tasksView, logistics:logisticsView, market:marketView, finance:financeView, research:researchView,
  colonies:coloniesView, surface:surfaceView, corporations:corporationsView, portal:portalView, chat:chatView,
  notifications:noticesView, ideas:ideasView, guide:guideView, profile:profileView, settings:settingsView, workspaces:workspacesView
};
const subtitles = {
  ship:"Флот, маршрут и оснащение", cargo:"Грузы и запасные модули на борту", stations:"Порты, стыковка и услуги",
  mining:"Ресурсы текущей системы", tasks:"Задания и очередь флота", logistics:"Перемещение грузов между трюмом и складами",
  market:"Ресурсы, перевозки и оснащение", finance:"Движение кредитов пилота", research:"Сканирование и разведданные",
  colonies:"Посадочные площадки и планетарные проекты", surface:"Разведка выбранного сектора",
  corporations:"Основатели, игроки и совместные операции", portal:"Проект межгалактического перехода", chat:"Связь с другими пилотами",
  notifications:"События корабля, экспедиций и сделок", ideas:"Предложения пилотов",
  guide:"Справочник по игровым действиям", profile:"Сведения о пилоте и его флоте", settings:"Параметры игрового интерфейса",
  outfitting:"Модули в отсеках и в трюме", workspaces:"Сохранённые игровые разделы"
};
const aliases = {shipyards:["market","market","shipyards"],"equipment-market":["market","market","modules"],
  "data-market":["market","market","data"],"company-chat":["chat","chat","corporation"],"company-store":["logistics","logistics","company"]};
const object = (id) => systems.flatMap(x=>x.objects).find(o=>o.id===id);
const systemOf = (id) => systems.find(v=>v.objects.some(o=>o.id===id));
const remaining = (o) => s.remaining[o.id]??o.available;
const total = (depot) => Object.values(depot).reduce((a,b)=>a+b,0);
const amount = (data) => Number(data.get("quantity"));
const uid = () => crypto.randomUUID();
const currentTime = () => new Intl.DateTimeFormat("ru-RU",{hour:"2-digit",minute:"2-digit"}).format(new Date());
const financeTime = () => new Intl.DateTimeFormat("ru-RU",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"}).format(new Date());

function context() {
  const ship=s.fleet[s.active], spec=ships[s.active], pilotSystem=systems.find(v=>v.id===ship.system)??systems[0];
  const system=systems.find(v=>v.id===ui.system)??pilotSystem;
  const current=system.objects.find(o=>o.id===ui.object)??system.objects[0];
  return {s,ui,ship,spec,system,current,pilotSystem,object,remaining,capacity:spec.capacity+(ship.modules.includes("hold")?60:0),
    used:total(ship.cargo),docked:object(ship.location)?.kind==="station"&&!ship.undocked&&!s.travel};
}

function store() {
  try {localStorage.setItem(key,JSON.stringify(s));} catch { /* The current session can still operate in memory. */ }
}
function say(text) {
  const toast=el("toast");
  clearTimeout(noticeTimer);
  toast.textContent=text;
  toast.classList.add("shown");
  noticeTimer=setTimeout(()=>toast.classList.remove("shown"),3400);
}
function ledger(name, delta) {
  s.balance+=delta;
  s.finance.unshift({date:financeTime(),name,amount:delta,balance:s.balance});
}
function notice(name,text,page,icon) {
  s.notices.unshift({id:uid(),name,text,page,time:currentTime(),read:false,icon});
}
function commit(message="") {
  store();
  render();
  if (message) say(message);
}
function cleanQty(q, max=Infinity) {
  if (!Number.isInteger(q)||q<1||q>max) throw Error("Укажите количество от 1 до "+fmt(max)+".");
  return q;
}
function ensure(ok,message) {
  if (!ok) throw Error(message);
}
function debit(n,name) {
  ensure(s.balance>=n,"Недостаточно кредитов.");
  ledger(name,-n);
}
function changeStock(depot,res,diff) {
  depot[res]=(depot[res]??0)+diff;
  if (!depot[res]) delete depot[res];
}
function activityStatus(c) {
  if (s.travel) return ["В полёте","amber"];
  if (s.mining) return ["Добыча","amber"];
  return c.docked?["Состыкован","green"]:["На орбите","cyan"];
}

function renderTop(c) {
  const unread=s.notices.filter(n=>!n.read).length;
  el("top").innerHTML=`<div class="topbar">
    ${iconBtn("Меню пилота","menu","nav","",{cls:"mobile-menu",active:ui.navigation})}
    <button class="identity" type="button" data-action="current-system" aria-label="Astra Journey. Карта текущей системы">
      <img src="assets/mark.svg" alt="" width="34" height="34"><span>ASTRA <b>JOURNEY</b><small>Терминал пилота</small></span></button>
    <div class="top-flight">${go(c.spec.name,"ship",{icon:"ship",cls:"top-ship"})}${label(...activityStatus(c))}</div>
    <div class="top-actions">
      ${btn("Поиск разделов","launcher","",{icon:"search",cls:"top-search"})}
      <span class="top-money">${go(credits(s.balance),"finance",{icon:"wallet",cls:"top-balance"})}</span>
      <div class="alert-button">${iconBtn("Уведомления","bell","open","notifications")}${unread?`<span aria-hidden="true">${unread>9?"9+":unread}</span>`:""}</div>
      ${go(s.name,"profile",{icon:"user",cls:"top-profile"})}
    </div></div>`;
}
function renderNav() {
  const active = {outfitting:"ship",surface:"colonies"}[ui.page]||ui.page;
  const nav=([id,text,icon])=>`<button type="button" class="nav-link" data-action="${id==="system"?"current-system":"open"}" data-value="${id}"${active===id?' aria-current="page"':""}>${glyph(icon)}<span>${esc(text)}</span></button>`;
  el("navigation").classList.toggle("nav-open",ui.navigation);
  el("navigation").innerHTML=`<nav aria-label="Разделы пилота">${groups.map(([group,items])=>`<div class="nav-group"><h2>${esc(group)}</h2>${items.map(nav).join("")}</div>`).join("")}</nav>
    <div class="nav-settings">
      ${nav(["workspaces","Рабочие пространства","grid"])}${nav(["settings","Настройки","settings"])}
      <p class="demo-label"><i></i>Демо-сцена</p></div>`;
}
function render() {
  const c=context();
  const active = document.activeElement;
  const restore = active && !modal.contains(active) && active.dataset?.action ? {
    action:active.dataset.action,value:active.dataset.value,region:active.closest("#top,#navigation,#screen")?.id
  } : null;
  document.body.classList.toggle("compact",s.settings.compact);
  document.body.classList.toggle("reduce-motion",s.settings.motion);
  renderTop(c);
  renderNav();
  const gamePage=ui.page==="system"||ui.page==="galaxy";
  const module=modules[ui.page];
  screen.innerHTML=(gamePage?"":`<div class="game-heading"><div><p class="eyebrow">${glyph(module.icon)}${ui.page==="surface"?"Эос IV":"Терминал пилота"}</p><h1>${module.title}</h1><p class="page-subtitle">${subtitles[ui.page]}</p></div>
    <div class="heading-actions">${ui.page==="surface"?go("К колониям","colonies",{icon:"planet"}):btn("К карте системы","current-system","",{icon:"orbit"})}</div></div>`)+views[ui.page](c);
  if (restore?.region && !modal.open) {
    const candidates=el(restore.region).querySelectorAll("[data-action]");
    [...candidates].find(b=>!b.disabled&&b.dataset.action===restore.action&&b.dataset.value===restore.value)?.focus({preventScroll:true});
  }
}
function showPage(page) {
  const alias=aliases[page];
  if (alias) { ui.tabs[alias[1]]=alias[2]; page=alias[0]; }
  if (!views[page]) return;
  if (modal.open) modal.close();
  ui.page=page;
  ui.navigation=false;
  ui.zoom=1;
  if (page==="surface") {s.landed=true;store();}
  render();
  screen.focus({preventScroll:true});
  window.scrollTo(0,0);
}
function selectSystem(id) {
  ui.system=id;
  ui.object=systems.find(x=>x.id===id).objects.find(o=>o.kind==="garden")?.id??systems.find(x=>x.id===id).objects[0].id;
  ui.galaxySelection=id;
  showPage("system");
}
function showModal(title, body) {
  confirmAction=undefined;
  el("modal-title").textContent=title;
  el("modal-content").innerHTML=body;
  if (!modal.open) modal.showModal();
  modal.querySelector("[autofocus]")?.focus();
}
function confirm(title, text, action, confirmText) {
  showModal(title,`<div class="section-body small-stack"><p>${esc(text)}</p><div class="action-row">${btn("Отмена","close")}${btn(confirmText,"confirm","",{cls:"primary"})}</div></div>`);
  confirmAction=action;
}
function formModal(title, action, body, text) {
  showModal(title,`<div class="section-body">${form(action,body,text)}</div>`);
}
const hidden = (name,val) => `<input type="hidden" name="${name}" value="${esc(val)}">`;
const cargo = () => context().ship.cargo;
function clearActivityTimer() {clearTimeout(activityTimer);}
function scheduleActivity() {
  clearActivityTimer();
  const next=s.travel??s.mining;
  if (!next) return;
  activityTimer=setTimeout(resolveActivity,Math.max(0,next.ends-Date.now()));
}
function resolveActivity() {
  const c=context();
  if (s.travel&&s.travel.ends<=Date.now()) {
    const target=s.travel;
    c.ship.location=target.destination;
    c.ship.system=target.system;
    c.ship.undocked=true;
    s.travel=null;
    ui.system=target.system;
    ui.object=target.destination;
    ui.galaxySelection=target.system;
    if (object(target.destination)?.kind==="station") ui.station=target.destination;
    notice("Корабль прибыл",c.spec.name+" · "+target.name,"ship","ship");
    commit("Прибытие · "+target.name);
  } else if (s.mining&&s.mining.ends<=Date.now()) {
    const o=object(s.mining.object);
    const n=Math.max(0,Math.min(s.mining.quantity,remaining(o),c.capacity-c.used));
    changeStock(c.ship.cargo,o.resource,n);
    s.remaining[o.id]=remaining(o)-n;
    s.mining=null;
    notice("Добыча завершена",resources[o.resource].name+" · "+fmt(n)+" ед.","cargo","pick");
    commit("В трюм поступило "+fmt(n)+" ед.");
  }
  scheduleActivity();
}
function beginRoute(id, interstellar=false) {
  const c=context();
  const system=interstellar?systems.find(x=>x.id===id):systemOf(id);
  const target=interstellar?(system.objects.find(o=>o.kind==="station")??system.objects.find(o=>o.kind!=="star")):object(id);
  ensure(target&&target.kind!=="star","Выберите доступную точку назначения.");
  ensure(c.ship.location!==target.id&&!s.travel&&!s.mining,"Корабль уже там или выполняет другое действие.");
  const name=interstellar?system.name+" · "+target.name:target.name;
  const cost=(system.id===c.ship.system?3:12)+Math.ceil(target.distance*2);
  ensure(c.ship.fuel>=cost,"Недостаточно топлива. Заправьтесь в порту или из трюма.");
  confirm(interstellar?"Гиперпереход":"Маршрут к объекту",`${name} · Расход топлива ${cost} ед.`,()=>{
    c.ship.fuel-=cost;
    s.travel={system:system.id,destination:target.id,name,ends:Date.now()+4200};
    scheduleActivity();
    commit("Корабль в пути · "+name);
  },"Начать полёт");
}
function refuel() {
  const c=context();
  const deficit=c.spec.fuel-c.ship.fuel;
  ensure(deficit>0,"Бак уже полон.");
  if (!c.docked) {
    const qty=Math.min(deficit,c.ship.cargo.fuel??0);
    ensure(qty>0,"В трюме нет топливных ячеек.");
    changeStock(c.ship.cargo,"fuel",-qty);
    c.ship.fuel+=qty;
    commit("Пополнено топлива · "+qty+" ед.");
    return;
  }
  confirm("Заправка в порту",`Пополнить ${deficit} ед. топлива за ${credits(deficit*resources.fuel.price)}.`,()=>{
    debit(deficit*resources.fuel.price,"Заправка в порту");
    c.ship.fuel=c.spec.fuel;
    commit("Бак заправлен");
  },"Заправить");
}
function recordStudy(id,source) {
  const prior=s.studied.find(x=>x.system===id);
  if (prior) Object.assign(prior,{status:"Изучено",source});
  else s.studied.push({system:id,status:"Изучено",source});
}
function move(direction) {
  const [dx,dy]={up:[0,-4],down:[0,4],left:[-4,0],right:[4,0]}[direction];
  s.position.x=Math.max(4,Math.min(96,s.position.x+dx));
  s.position.y=Math.max(7,Math.min(94,s.position.y+dy));
  const pilot=el("surface-player");
  if (pilot) {pilot.style.setProperty("--x",s.position.x+"%");pilot.style.setProperty("--y",s.position.y+"%");}
  store();
}
function selectLauncher(query) {
  const term=query.trim().toLocaleLowerCase("ru");
  const entries=Object.entries(modules).filter(([,m])=>m.title.toLocaleLowerCase("ru").includes(term));
  el("launcher-results").innerHTML=entries.map(([id,m])=>`<button class="select-card" data-action="open" data-value="${id}">${item(m.title,"",m.icon,"amber")}</button>`).join("")||empty("Разделы не найдены","search");
}
function launcher() {
  showModal("Каталог игровых разделов",`<div class="section-body"><label class="field"><span class="visually-hidden">Поиск раздела</span><input id="launcher-search" type="search" placeholder="Например, логистика" autofocus></label></div><div class="select-list" id="launcher-results"></div>`);
  selectLauncher("");
}
function toggleItem(items,id) {
  const index=items.indexOf(id);
  if (index===-1) items.push(id);
  else items.splice(index,1);
}

const actions = {
  open:showPage,
  "current-system":()=>{const {ship}=context();if(ui.system===ship.system) showPage("system");else selectSystem(ship.system);},
  "open-station":(id)=>{ui.station=id;showPage("stations");},
  nav:()=>{ui.navigation=!ui.navigation;render();},
  launcher,
  close:()=>modal.close(),
  confirm:()=>{
    const callback=confirmAction;
    confirmAction=undefined;
    modal.close();
    callback?.();
  },
  tab:(v)=>{const [key,value]=v.split("|");ui.tabs[key]=value;render();},
  "select-object":(id)=>{ui.object=id;render();},
  "select-system":(id)=>{ui.galaxySelection=id;render();},
  "view-system":selectSystem,
  labels:()=>{s.settings.labels=!s.settings.labels;commit();},
  zoom:(v)=>{ui.zoom=v==="0"?1:Math.round(Math.max(1,Math.min(1.6,ui.zoom+Number(v)*.2))*10)/10;render();},
  pin:(id)=>{toggleItem(s.pin,id);commit(s.pin.includes(id)?"Объект закреплён":"Объект откреплён");},
  route:beginRoute,
  jump:(id)=>beginRoute(id,true),
  "station-route":beginRoute,
  "cancel-route":()=>{s.travel=null;scheduleActivity();commit("Маршрут отменён");},
  dock:(id)=>{
    const ship=context().ship;
    ensure(ship.location===id&&object(id)?.kind==="station"&&!s.travel,"Сначала подлетите к станции.");
    ship.undocked=!ship.undocked;
    commit(ship.undocked?"Корабль на орбите":"Стыковка завершена");
  },
  refuel,
  station:(id)=>{ui.station=id;render();},
  "station-note":(id)=>{
    const note=s.stationNotes[id];
    formModal("Личное название и заметка","station-note",hidden("station",id)+
      `<label class="field">Личное название<input name="name" maxlength="60" value="${esc(note?.name)}"></label><label class="field">Заметка<textarea name="text" maxlength="300" rows="4">${esc(note?.text)}</textarea></label>`,"Сохранить");
  },
  "activate-ship":(id)=>{ensure(s.fleet[id]&&!s.travel&&!s.mining,"Завершите действие активного корабля.");s.active=id;commit("Активен "+ships[id].name);},
  equip:(id)=>{
    const c=context(), m=equipment[id], used=c.ship.modules.reduce((n,x)=>n+equipment[x].size,0);
    ensure(c.docked&&s.equipment.includes(id)&&used+m.size<=c.spec.modules,"Для установки нужен свободный отсек и стыковка.");
    ensure(!c.ship.modules.some(x=>equipment[x].slot===m.slot),"В этом отсеке уже установлен модуль.");
    s.equipment.splice(s.equipment.indexOf(id),1);c.ship.modules.push(id);commit("Модуль установлен");
  },
  unequip:(id)=>{
    const c=context();
    ensure(c.docked&&c.ship.modules.includes(id),"Модуль можно снять после стыковки.");
    ensure(id!=="hold"||c.used<=c.spec.capacity,"Освободите место в трюме перед снятием модуля.");
    c.ship.modules.splice(c.ship.modules.indexOf(id),1);s.equipment.push(id);commit("Модуль перемещён в трюм");
  },
  mine:(id)=>{
    const c=context(), o=object(id);
    ensure(c.ship.location===id&&o?.resource&&!s.travel&&!s.mining,"Подлетите к месторождению и завершите активные действия.");
    const q=Math.min(remaining(o),c.capacity-c.used,24+(c.ship.modules.includes("drill")?20:0));
    ensure(q>0,"Запас истощён или трюм заполнен.");
    s.mining={object:id,quantity:q,ends:Date.now()+4200};
    scheduleActivity();commit("Цикл добычи запущен");
  },
  "stop-mining":()=>{s.mining=null;scheduleActivity();commit("Добыча остановлена");},
  "task-state":(v)=>{
    const [id,status]=v.split("|"), t=s.tasks.find(t=>t.id===id);
    ensure(t,"Задача уже закрыта.");
    if (status==="running") ensure(!s.tasks.some(x=>x.id!==t.id&&x.ship===t.ship&&x.status==="running"),"На этом корабле уже выполняется задача.");
    if (status==="done"&&t.reward) {
      const inventory=s.fleet[t.ship].cargo;
      ensure(!t.resource||(inventory[t.resource]??0)>=t.quantity,"Для завершения доставки добавьте требуемый груз в трюм.");
      if (t.resource) changeStock(inventory,t.resource,-t.quantity);
      ledger("Награда за задачу · "+t.name,t.reward);
    }
    t.status=status;
    if (status==="done") notice("Задача завершена",t.name,"tasks","check");
    commit(status==="done"?"Задача завершена":"Состояние задачи обновлено");
  },
  "transfer-resource":(id)=>formModal("Перемещение ресурса","transfer",hidden("resource",id)+hidden("from","cargo")+
    select("to","Склад",depotOptions.slice(1))+numberField("quantity","Количество",cargo()[id],1,cargo()[id]),"Переместить"),
  trade:(v)=>{
    const [tab,id,direction]=v.split("|"), r=resources[id];
    const c=context();
    const available=s.stock[tab+"|"+id]??r.stock;
    const max=direction==="buy"?Math.min(c.capacity-c.used,available):c.ship.cargo[id]??0;
    const price=Math.ceil(r.price*(tab==="global"?1.2:1));
    ensure(c.docked&&max>0,"Проверьте стыковку и свободное место в трюме.");
    formModal(`${direction==="buy"?"Покупка":"Продажа"} · ${r.name}`,"trade",hidden("tab",tab)+hidden("resource",id)+hidden("direction",direction)+
      `<p class="notice">${credits(price)} за единицу</p>`+numberField("quantity","Количество",Math.min(max,10),1,max),direction==="buy"?"Купить":"Продать");
  },
  "buy-order":(id)=>{
    const o=marketOrders.find(x=>x.id===id);
    confirm("Купить партию?",`${resources[o.resource].name} · ${o.quantity} ед. · ${credits(o.price*o.quantity)}`,()=>{
      const c=context();
      ensure(c.docked&&!s.orders.includes(id)&&c.used+o.quantity<=c.capacity,"Проверьте стыковку и свободное место в трюме.");
      debit(o.price*o.quantity,"Покупка партии · "+resources[o.resource].name);
      changeStock(c.ship.cargo,o.resource,o.quantity);s.orders.push(id);commit("Груз принят в трюм");
    },"Купить");
  },
  "buy-data":(id)=>{
    const system=systems.find(x=>x.id===id), price=260+(systems.indexOf(system)-1)*120;
    confirm("Купить разведданные?",system.name+" · "+credits(price),()=>{
      debit(price,"Покупка разведданных · "+system.name);recordStudy(id,"Купленные разведданные");commit("Сведения в архиве");
    },"Купить");
  },
  delivery:(id)=>{
    const d=deliveries.find(x=>x.id===id);
    s.deliveries.push(id);s.tasks.push({id:uid(),name:d.name,type:"Перевозка",ship:s.active,status:"queued",target:d.route,reward:d.reward,resource:d.resource,quantity:d.quantity});
    commit("Заказ добавлен в планировщик");
  },
  "buy-ship":(id)=>{
    const model=ships[id];
    confirm("Купить "+model.name+"?",`${model.role} · ${credits(model.price)}`,()=>{
      const c=context();
      ensure(c.docked&&!s.fleet[id],"Покупка доступна на станции.");
      debit(model.price,"Покупка корабля · "+model.name);
      s.fleet[id]={fuel:model.fuel,location:c.ship.location,system:c.ship.system,cargo:{},modules:[]};commit("Корабль добавлен во флот");
    },"Купить");
  },
  "buy-equipment":(id)=>{
    const module=equipment[id];
    confirm("Купить модуль?",module.name+" · "+credits(module.price),()=>{
      ensure(context().docked,"Покупка доступна после стыковки.");
      debit(module.price,"Покупка модуля · "+module.name);s.equipment.push(id);commit("Модуль в трюме");
    },"Купить");
  },
  scan:(id)=>{
    ensure(context().ship.system===id&&!s.travel,"Сначала войдите в выбранную систему.");
    recordStudy(id,"Личное исследование");
    notice("Исследование завершено",context().pilotSystem.name,"research","scan");commit("Данные добавлены в архив");
  },
  sector:(id)=>{s.selectedSector=id;s.position={x:50,y:59};commit();},
  "colony-start":(id)=>{s.projects[id]={paid:0,status:"Финансирование"};commit("Проект открыт");},
  "contribute-colony":(id)=>{
    const sector=colonySectors.find(x=>x.id===id);
    const max=sector.goal-s.projects[id].paid;
    formModal("Вклад в проект · "+sector.name,"colony",hidden("sector",id)+numberField("quantity","Вклад, CR",Math.min(max,500),1,max),"Внести вклад");
  },
  "colony-complete":(id)=>{
    const sector=colonySectors.find(x=>x.id===id);
    s.projects[id].status="Колонизация завершена";notice("Колонизация завершена",sector.name,"colonies","flag");commit("Посадочная площадка готова");
  },
  walk:move,
  sample:()=>{
    const sector=colonySectors.find(x=>x.id===s.selectedSector);
    showModal("Сведения о местности",`<div class="section-body">${facts([["Сектор",sector.name],["Месторождение",sector.ore],["Запасы воды",sector.water]])}</div>`);
  },
  "leave-surface":()=>{s.landed=false;store();showPage("colonies");say("Пилот вернулся на орбиту");},
  company:(id)=>{ui.company=id;ui.tabs.company="overview";render();},
  "new-company":()=>formModal("Создать корпорацию","company",input("title","Название","Название корпорации")+input("tag","Сокращение","Например, AJ",5)+area("text","Описание","Чем занимается корпорация?"),"Создать"),
  "leave-company":()=>confirm("Покинуть корпорацию?","Вы станете свободным пилотом.",()=>{s.company="";commit("Вы покинули корпорацию");},"Покинуть"),
  "join-company":(id)=>{
    ensure(!s.company,"Сначала покиньте текущую корпорацию.");
    if (id==="academy") s.company=id;
    else s.applications.push(id);
    commit(id==="academy"?"Вы вступили в Академию":"Заявка отправлена");
  },
  "contribute-portal":()=>formModal("Вклад в Портал Эдема","portal-pledge",numberField("quantity","Вклад, CR",Math.min(500,10000-s.portal),1,10000-s.portal),"Внести вклад"),
  "favorite-message":(id)=>{toggleItem(s.favorites,id);commit();},
  notice:(id)=>{
    const event=s.notices.find(n=>n.id===id);
    event.read=true;commit();
    showModal(event.name,`<div class="section-body small-stack"><p>${esc(event.text)}</p>${go(modules[event.page].title,event.page,{icon:event.icon,cls:"primary"})}</div>`);
  },
  "read-all":()=>{s.notices.forEach(n=>n.read=true);commit("Все события прочитаны");},
  "idea-detail":(id)=>{
    const entry=s.ideas.find(x=>x.id===id);
    showModal(entry.name,`<div class="section-body small-stack">${label(entry.status,"amber")}<p>${esc(entry.text)}</p><p class="subtle">${esc(entry.author)} · ${esc(entry.category)}</p></div>`);
  },
  "guide-detail":(id)=>{
    const entry=knowledge.find(x=>x.id===id);
    showModal(entry.title,`<div class="section-body small-stack"><p>${esc(entry.body)}</p><div class="action-row">${go(modules[entry.page].title,entry.page,{icon:modules[entry.page].icon,cls:"primary"})}
      ${btn(s.readGuide.includes(id)?"Убрать из избранного":"В избранное","guide-fav",id,{icon:"pin"})}</div></div>`);
  },
  "guide-fav":(id)=>{toggleItem(s.readGuide,id);commit();actions["guide-detail"](id);},
  setting:(id)=>{s.settings[id]=!s.settings[id];commit();},
  "remove-space":(index)=>{s.workspaces.splice(Number(index),1);commit("Раздел убран из быстрого доступа");},
  reset:()=>confirm("Начать демо заново?","Ваши маршруты, сделки и другие изменения в этой сцене будут сброшены.",()=>{
    clearActivityTimer();s=structuredClone(initial);ui=freshUI();commit("Демо-сцена сброшена");screen.focus({preventScroll:true});window.scrollTo(0,0);
  },"Сбросить")
};

function textValue(data,key) {
  const value=String(data.get(key)??"").trim();
  ensure(value,"Заполните все обязательные поля.");
  return value;
}
const forms = {
  task:(data)=>{
    const ship=textValue(data,"ship");
    ensure(s.fleet[ship],"Выберите корабль из флота.");
    s.tasks.push({id:uid(),name:textValue(data,"title"),type:textValue(data,"kind"),ship,status:"queued",target:textValue(data,"target"),reward:0});
    ui.tabs.tasks="all";return "Задача добавлена";
  },
  transfer:(data)=>{
    const c=context(), from=data.get("from"), to=data.get("to"), res=data.get("resource");
    const depots={cargo:c.ship.cargo,...s.warehouses};
    ensure(c.docked,"Для перемещения нужна стыковка.");
    ensure(from!==to&&depots[from]&&depots[to]&&resources[res],"Выберите разные места отправления и назначения.");
    ensure(s.company||![from,to].includes("company"),"Корпоративный склад доступен участникам.");
    const q=cleanQty(amount(data),depots[from][res]??0);
    ensure(to!=="cargo"||q+c.used<=c.capacity,"В трюме недостаточно места.");
    changeStock(depots[from],res,-q);changeStock(depots[to],res,q);ui.tabs.logistics=to;
    return "Ресурс перемещён · "+fmt(q)+" ед.";
  },
  trade:(data)=>{
    const c=context(), tab=data.get("tab"), id=data.get("resource"), dir=data.get("direction"), r=resources[id];
    ensure(c.docked&&r&&["local","global"].includes(tab),"Торговля доступна после стыковки.");
    const key=tab+"|"+id, stock=s.stock[key]??r.stock, price=Math.ceil(r.price*(tab==="global"?1.2:1));
    if (dir==="buy") {
      const q=cleanQty(amount(data),Math.min(stock,c.capacity-c.used));
      debit(price*q,"Покупка · "+r.name);
      changeStock(c.ship.cargo,id,q);s.stock[key]=stock-q;
      return "Груз принят · "+q+" ед.";
    }
    const q=cleanQty(amount(data),c.ship.cargo[id]??0);
    changeStock(c.ship.cargo,id,-q);s.stock[key]=stock+q;
    ledger("Продажа · "+r.name,price*q);
    return "Груз продан · "+credits(price*q);
  },
  "station-note":(data)=>{
    const id=textValue(data,"station"), name=String(data.get("name")??"").trim(), text=String(data.get("text")??"").trim();
    ensure(object(id)?.kind==="station","Выберите станцию.");
    s.stationNotes[id]={name,text};return "Заметка сохранена";
  },
  colony:(data)=>{
    const id=data.get("sector"), sector=colonySectors.find(x=>x.id===id), project=s.projects[id];
    ensure(sector&&project?.status==="Финансирование","Взнос для этого проекта недоступен.");
    const q=cleanQty(amount(data),sector.goal-project.paid);
    debit(q,"Вклад в колонию · "+sector.name);project.paid+=q;
    if (project.paid>=sector.goal) project.status="Строительство";
    return project.status==="Строительство"?"Строительство началось":"Вклад принят";
  },
  "portal-pledge":(data)=>{
    const q=cleanQty(amount(data),10000-s.portal);
    debit(q,"Вклад в Портал Эдема");s.portal+=q;
    if (s.portal>=10000) notice("Портал активирован","Открыт межгалактический переход из Нокса.","portal","portal");
    return "Вклад в проект принят";
  },
  portal:(data)=>{
    const c=context();
    ensure(s.portal>=10000,"Переход откроется после завершения сбора взносов.");
    ensure(c.ship.system==="nox"&&!s.travel,"Сначала войдите в систему Нокс у центральной чёрной дыры.");
    s.galaxy=textValue(data,"destination");
    notice("Межгалактический переход","Вход в галактику "+s.galaxy,"galaxy","portal");
    return "Переход выполнен · "+s.galaxy;
  },
  company:(data)=>{
    ensure(!s.company,"Сначала покиньте текущую корпорацию.");
    const id=uid(), tag=textValue(data,"tag").toUpperCase();
    ensure(![...corporations,...s.ownCorporations].some(x=>x.tag===tag),"Сокращение уже занято.");
    s.ownCorporations.push({id,name:textValue(data,"title"),tag,type:"Корпорация игроков",members:1,region:context().pilotSystem.region,asset:"flag",description:textValue(data,"text")});
    s.company=id;ui.company=id;ui.tabs.company="overview";return "Корпорация создана";
  },
  message:(data)=>{
    const channel=ui.tabs.chat;
    ensure(channel!=="corporation"||s.company,"Корпоративный канал доступен участникам.");
    s.messages.push({id:uid(),channel,author:s.name,time:currentTime(),text:textValue(data,"message")});
    return "Сообщение отправлено";
  },
  idea:(data)=>{
    s.ideas.unshift({id:uid(),name:textValue(data,"title"),text:textValue(data,"text"),category:textValue(data,"category"),author:s.name,mine:true,status:"На рассмотрении"});
    ui.tabs.ideas="mine";return "Идея отправлена на рассмотрение";
  },
  workspace:(data)=>{
    const page=textValue(data,"page");
    ensure(modules[page],"Выберите игровой раздел.");
    s.workspaces.push({name:textValue(data,"name"),page});return "Раздел сохранён";
  }
};

document.addEventListener("click",event=>{
  const button=event.target.closest("button[data-action]");
  if (!button||button.disabled) return;
  const action=actions[button.dataset.action];
  if (!action) return;
  try {action(button.dataset.value??"");} catch (error) {say(error.message);}
});
document.addEventListener("change",event=>{
  const control=event.target.closest("[data-select]");
  if (control) actions[control.dataset.select](control.value);
});
document.addEventListener("submit",event=>{
  const formElement=event.target.closest("form[data-form]");
  if (!formElement) return;
  event.preventDefault();
  try {
    const message=forms[formElement.dataset.form](new FormData(formElement));
    if (modal.open) modal.close();
    commit(message);
    if (formElement.dataset.form==="message") {
      const feed=screen.querySelector(".chat-feed");
      feed.scrollTop=feed.scrollHeight;
      screen.querySelector('input[name="message"]').focus();
    }
  } catch (error) {
    const alert=formElement.querySelector(".form-error");
    alert.textContent=error.message;
    alert.hidden=false;
  }
});
document.addEventListener("input",event=>{
  if (event.target.id==="launcher-search") selectLauncher(event.target.value);
  if (event.target.id==="guide-search") {
    ui.guideQuery=event.target.value;
    el("guide-items").innerHTML=guideItems(context(),ui.guideQuery);
  }
});
document.addEventListener("keydown",event=>{
  if ((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k") {event.preventDefault();launcher();return;}
  if (event.key==="Escape"&&ui.navigation&&!modal.open) {ui.navigation=false;render();return;}
  if (event.target.id==="launcher-search"&&event.key==="Enter") {el("launcher-results").querySelector("button")?.click();return;}
  if (ui.page!=="surface"||modal.open||event.target.matches("input,textarea,select")) return;
  const direction={ArrowUp:"up",ArrowDown:"down",ArrowRight:"right",ArrowLeft:"left",w:"up",s:"down",a:"left",d:"right"}[event.key];
  if (direction) {event.preventDefault();move(direction);}
});
modal.addEventListener("click",event=>{
  if (event.target!==modal) return;
  const b=modal.getBoundingClientRect();
  if (event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom) modal.close();
});
const initialShip=s.fleet[s.active];
if(initialShip.system!=="helios"){ui.system=initialShip.system;ui.object=initialShip.location;ui.galaxySelection=initialShip.system;}
render();
resolveActivity();
