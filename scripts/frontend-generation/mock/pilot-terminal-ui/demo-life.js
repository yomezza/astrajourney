import { systems, colonySectors, corporations, channels, knowledge, modules, ships } from "./demo-data.js";
import { btn, go, iconBtn, glyph, fmt, esc, credits, label, panel, table, item, empty, meter, thumb, facts, tabs, select, numberField, input, area, form } from "./demo-ui.js";

export function researchView(c) {
  const sources=[["all","Все"],["own","Личные"],["received","Полученные"]];
  const filter=c.ui.tabs.research;
  const entries=c.s.studied.filter(x=>filter==="all"||(filter==="own"?x.source==="Личное исследование":x.source!=="Личное исследование"));
  return `<div class="page-grid columns-wide">${panel("Архив исследований",`<div class="section-body">${tabs("research",sources,filter,"Источник разведданных")}</div>
    ${table("Архив исследований",["Система","Источник","Статус",""],entries.map(x=>{
      const system=systems.find(s=>s.id===x.system);
      return [item(system.name,system.region,"galaxy","cyan"),esc(x.source),label(x.status,x.status==="Изучено"?"green":"amber"),btn("Открыть карту","view-system",system.id,{icon:"orbit"})];
    }),"Нет исследований в этой категории")}`,{icon:"scan"})}
    ${panel("Сканирование",`<div class="section-body small-stack">${thumb(c.pilotSystem.objects[0].asset,"","object-hero")}
      <h3>${esc(c.pilotSystem.name)}</h3><p>${c.pilotSystem.objects.length} объектов в системе</p>
      ${btn("Исследовать систему","scan",c.pilotSystem.id,{icon:"scan",cls:"primary",disabled:!!c.s.travel||c.s.studied.some(x=>x.system===c.pilotSystem.id&&x.status==="Изучено")})}
      ${go("Купить разведданные","data-market",{icon:"market"})}</div>`,{icon:"galaxy"})}</div>`;
}

export function coloniesView(c) {
  const sector=colonySectors.find(x=>x.id===c.s.selectedSector);
  const project=c.s.projects[sector.id];
  const pins=colonySectors.map(s=>`<button class="sector-pin" type="button" data-action="sector" data-value="${s.id}" aria-pressed="${s.id===sector.id}" style="--x:${s.x}%;--y:${s.y}%"><span></span>${esc(s.name)}</button>`).join("");
  return `<div class="page-grid columns-wide">${panel("Эос IV",`<div class="colony-globe">${thumb("object-garden.svg","Планета Эос IV")}${pins}</div>
    <div class="section-body small-stack"><div class="toolbar">${colonySectors.map(s=>btn(s.name,"sector",s.id,{active:s.id===sector.id})).join("")}</div>
    ${go(c.s.landed?"Вернуться на поверхность":"Осмотреть поверхность","surface",{icon:"planet",cls:"primary"})}</div>`,{icon:"planet",description:"Садовый мир в системе Гелиос"})}
    <div class="panel-stack">${panel(sector.name,`<div class="section-body small-stack">${facts([["Рельеф",sector.biome],["Вода",sector.water],["Месторождение",sector.ore]])}
      ${project?label(project.status,project.status==="Колонизация завершена"?"green":"amber"):label("Свободный сектор","cyan")}
      ${project?meter("Вклад",project.paid,sector.goal):""}
      <div class="action-row">${!project?btn("Начать проект","colony-start",sector.id,{icon:"plus",cls:"primary"}):""}
      ${project?.status==="Финансирование"?btn("Внести вклад","contribute-colony",sector.id,{icon:"wallet",cls:"primary"}):""}
      ${project?.status==="Строительство"?btn("Завершить строительство","colony-complete",sector.id,{icon:"check",cls:"primary"}):""}</div>
    </div>`,{icon:"flag"})}
    ${panel("Мои проекты",`<div class="quick-list">${colonySectors.filter(s=>c.s.projects[s.id]).map(s=>`<div>${btn(s.name,"sector",s.id,{icon:"flag",cls:"event-link"})}${label(c.s.projects[s.id].status,"amber")}</div>`).join("")||empty("Проектов пока нет","flag")}</div>`,{icon:"clock"})}</div></div>`;
}

const surfaceMarks = [
  ["water",12,22,32],["tree_green_medium",34,18,14],["tree_green_medium",53,22,12],
  ["ore_outcrop",72,45,11],["rock_large",30,57,9],["tree_green_medium",15,77,13],
  ["ore_outcrop",82,78,10],["rock_large",67,23,9],["landing_module",48,42,19]
];
export function surfaceView(c) {
  const sector=colonySectors.find(x=>x.id===c.s.selectedSector);
  return `<div class="page-grid columns-wide">${panel(sector.name,`<div class="surface" id="surface-world" tabindex="0" aria-label="Поверхность. Управление клавишами со стрелками">
    ${surfaceMarks.map(([name,x,y,w])=>`<img class="surface-prop" style="--x:${x}%;--y:${y}%;--w:${w}%" src="assets/surface/${name}.png" alt="">`).join("")}
    <img id="surface-player" class="surface-player" style="--x:${c.s.position.x}%;--y:${c.s.position.y}%" src="assets/surface/explorer_suit.png" alt="Пилот">
    </div>
    <div class="section-body toolbar surface-controls"><div role="group" aria-label="Перемещение">${[["up","Вверх","↑"],["left","Влево","←"],["down","Вниз","↓"],["right","Вправо","→"]].map(([key,title,arrow])=>`<button type="button" class="btn" aria-label="${title}" data-action="walk" data-value="${key}">${arrow}</button>`).join("")}</div>
    ${btn("Осмотреть местность","sample","",{icon:"scan",cls:"primary"})}</div>`,{icon:"planet",description:"Поверхность Эос IV"})}
  ${panel("Посадочная площадка",`<div class="section-body small-stack">${facts([["Сектор",sector.name],["Рельеф",sector.biome],["Месторождение",sector.ore]])}
  <p>Передвигайтесь кнопками или клавишами со стрелками.</p>
  ${btn("Вернуться на орбиту","leave-surface","",{icon:"ship"})}</div>`,{icon:"ship"})}</div>`;
}

export function corporationsView(c) {
  const all=[...corporations,...c.s.ownCorporations];
  const group=all.find(g=>g.id===c.ui.company)||all[0];
  const current=c.s.company===group.id;
  const tab=c.ui.tabs.company;
  const summary={overview:`<p>${esc(group.description)}</p>${facts([["Регион",group.region],["Участники",group.members],["Репутация",current?"120":"0"]])}`,
    members:`<div class="quick-list"><div>${item(group.name,"Управление","flag","amber")}</div>${current?`<div>${item(c.s.name,"Пилот","user","cyan")}</div>`:""}</div>`,
    finance:current?`${facts([["Фонд корпорации","42 400 CR"],["Доля пилота","0 CR"]])}${go("Корпоративный склад","company-store",{icon:"cargo"})}`:empty("Финансы видны участникам","wallet")};
  return `<div class="page-grid">${panel("Основатели и корпорации",`<div class="select-list">${all.map(o=>`<button class="select-card" data-action="company" data-value="${esc(o.id)}" aria-pressed="${o.id===group.id}">${item(o.name,`${o.tag} · ${o.type}`,o.asset,"amber")}${o.id===c.s.company?label("Вы участник","green"):""}</button>`).join("")}</div>`,{icon:"flag",extra:btn("Создать","new-company","",{icon:"plus",disabled:!!c.s.company})})}
  ${panel(group.name,`<div class="section-body small-stack">${tabs("company",[["overview","Обзор"],["members","Участники"],["finance","Финансы"]],tab,"Информация о корпорации")}${summary[tab]}
    <div class="action-row">${current?btn("Покинуть корпорацию","leave-company",group.id,{cls:"danger"}):
    btn(c.s.applications.includes(group.id)?"Заявка отправлена":group.id==="academy"?"Присоединиться":"Подать заявку","join-company",group.id,{cls:"primary",disabled:!!c.s.company||c.s.applications.includes(group.id)})}
    ${current?go("Чат корпорации","company-chat",{icon:"chat"}):""}</div></div>`,{icon:"flag",extra:label(group.tag,"amber")})}</div>`;
}

export function portalView(c) {
  const available=c.s.portal>=10000;
  return `<div class="page-grid columns-wide">${panel("Межгалактический переход",`${thumb("object-black-hole.svg","Центральная чёрная дыра","portal-art")}
    <div class="section-body small-stack">${label(available?"Портал активирован":"Идёт сбор взносов",available?"green":"amber")}
    <p>Совместный проект у центральной чёрной дыры. Взносы приближают открытие перехода.</p>
    ${meter("Вклад сообщества, CR",c.s.portal,10000)}
    ${btn("Внести вклад","contribute-portal","",{icon:"wallet",cls:"primary",disabled:available})}</div>`,{icon:"portal"})}
    ${panel("Галактика назначения",`<div class="section-body small-stack">
      ${facts([["Текущая галактика",c.s.galaxy],["Точка перехода","Нокс"],["Положение корабля",c.pilotSystem.name]])}
      ${form("portal",select("destination","Назначение",[[c.s.galaxy==="Эдем"?"Иггдрасиль":"Эдем",c.s.galaxy==="Эдем"?"Иггдрасиль":"Эдем"]]),"Перейти")}
      ${go("Открыть галактическую карту","galaxy",{icon:"galaxy"})}</div>`,{icon:"galaxy"})}</div>`;
}

export function chatView(c) {
  const channel=c.ui.tabs.chat;
  const feed=c.s.messages.filter(m=>channel==="favorites"?c.s.favorites.includes(m.id):m.channel===channel);
  return panel("Каналы связи",`<div class="section-body">${tabs("chat",channels,channel,"Канал чата")}</div>
    <div class="chat-feed" aria-label="Сообщения">${feed.map(m=>`<article class="message"><span class="avatar">${esc(m.author.slice(0,2).toUpperCase())}</span><div><header><strong>${esc(m.author)}</strong><time>${esc(m.time)}</time></header><p>${esc(m.text)}</p></div>${iconBtn(c.s.favorites.includes(m.id)?"Убрать из избранного":"В избранное","pin","favorite-message",m.id,{active:c.s.favorites.includes(m.id)})}</article>`).join("")||empty("В этом канале пока нет сообщений","chat")}</div>
    ${channel!=="favorites"?`<div class="section-body">${form("message",input("message","Сообщение","Напишите сообщение",400),"Отправить")}</div>`:""}`,{icon:"chat"});
}

export function noticesView(c) {
  const filter=c.ui.tabs.notices;
  const rows=c.s.notices.filter(n=>filter==="all"||!n.read);
  return panel("Журнал пилота",`<div class="section-body">${tabs("notices",[["all","Все"],["new","Непрочитанные"]],filter,"Фильтр уведомлений")}</div>
  <div class="select-list">${rows.map(n=>`<button class="select-card" data-action="notice" data-value="${esc(n.id)}">${item(n.name,n.text,n.icon,n.read?"":"amber")}<span class="notice-time">${!n.read?label("Новое","amber"):""}<time>${esc(n.time)}</time></span></button>`).join("")||empty("Новых уведомлений нет","bell")}</div>`,
  {icon:"bell",extra:btn("Отметить все прочитанными","read-all","",{icon:"check",disabled:!c.s.notices.some(n=>!n.read)})});
}

export function ideasView(c) {
  const tab=c.ui.tabs.ideas;
  const ideas=c.s.ideas.filter(i=>tab!=="mine"||i.mine);
  const content=tab==="form"?`<div class="section-body">${form("idea",input("title","Название идеи","Короткий заголовок",70)+select("category","Категория",["Навигация","Логистика","Интерфейс","Экономика","Другое"].map(v=>[v,v]))+area("text","Описание","Как это будет работать?"),"Отправить идею")}</div>`:
    `<div class="select-list">${ideas.map(i=>`<button class="select-card" data-action="idea-detail" data-value="${esc(i.id)}">${item(i.name,`${i.category} · ${i.author}`,"idea","amber")}${label(i.status,i.status==="Одобрено"?"green":"amber")}</button>`).join("")||empty("Здесь пока нет предложений","idea")}</div>`;
  return panel("Идеи сообщества",`<div class="section-body">${tabs("ideas",[["community","Идеи сообщества"],["mine","Мои идеи"],["form","Предложить идею"]],tab,"Разделы предложений")}</div>${content}`,{icon:"idea"});
}

export function guideItems(c, query="") {
  const lower=query.trim().toLocaleLowerCase("ru");
  return knowledge.filter(k=>(c.ui.tabs.guide==="all"||c.s.readGuide.includes(k.id))&&`${k.title} ${k.category} ${k.body}`.toLocaleLowerCase("ru").includes(lower))
    .map(k=>`<button class="select-card" type="button" data-action="guide-detail" data-value="${k.id}">${item(k.title,k.category,"book","cyan")}${glyph("chevron")}</button>`).join("")||empty("Темы не найдены","book");
}
export function guideView(c) {
  return panel("База знаний пилота",`<div class="section-body toolbar">
    ${tabs("guide",[["all","Все темы"],["favorites","Избранное"]],c.ui.tabs.guide,"Темы руководства")}
    <label class="field inline"><span class="visually-hidden">Поиск по руководству</span><input id="guide-search" type="search" placeholder="Поиск по темам" value="${esc(c.ui.guideQuery)}"></label></div>
    <div class="select-list" id="guide-items">${guideItems(c,c.ui.guideQuery)}</div>`,{icon:"book"});
}

export function profileView(c) {
  const company=[...corporations,...c.s.ownCorporations].find(x=>x.id===c.s.company);
  return `<div class="page-grid">${panel(c.s.name,`<div class="section-body small-stack"><span class="avatar large">${esc(c.s.name.slice(0,2).toUpperCase())}</span>
    ${facts([["Позывной",c.s.name],["Стаж","Пилот II"],["Корпорация",company?.name??"Свободный пилот"],["Корабли",Object.keys(c.s.fleet).length],["Баланс",credits(c.s.balance)]])}
    <div class="action-row">${go("Финансы","finance",{icon:"wallet"})}${go("Настройки","settings",{icon:"settings"})}</div></div>`,{icon:"user"})}
    ${panel("Мои корабли",`<div class="quick-list">${Object.keys(c.s.fleet).map(id=>`<div>${item(ships[id].name,ships[id].role,"ship","cyan")}${id===c.s.active?label("Активен","green"):""}</div>`).join("")}</div>`,{icon:"ship"})}</div>`;
}

export function settingsView(c) {
  const toggles=[["labels","Подписи на карте"],["compact","Компактные таблицы"],["motion","Ограничить анимацию интерфейса"]];
  return `<div class="page-grid">${panel("Отображение",`<div class="quick-list">${toggles.map(([k,t])=>`<div><span>${t}</span>${btn(c.s.settings[k]?"Включено":"Выключено","setting",k,{active:c.s.settings[k]})}</div>`).join("")}</div>`,{icon:"settings"})}
    ${panel("Демо-сцена",`<div class="section-body small-stack"><p>Изменения сохраняются в этом браузере.</p>
    <a class="btn" href="komponenty.html">${glyph("grid")}Песочница компонентов</a>
    ${btn("Сбросить демо-сцену","reset","",{cls:"danger"})}</div>`,{icon:"grid"})}</div>`;
}

export function workspacesView(c) {
  return `<div class="page-grid">${panel("Быстрый доступ",`<div class="select-list">${c.s.workspaces.map((w,i)=>`<div class="task-entry">
    <div class="task-title">${item(w.name,modules[w.page].title,modules[w.page].icon,"amber")}</div><div class="action-row">${go("Открыть",w.page,{cls:"primary"})}${btn("Убрать","remove-space",i)}</div>
  </div>`).join("")||empty("Нет сохранённых страниц","grid")}</div>`,{icon:"grid"})}
    ${panel("Сохранить раздел",`<div class="section-body">${form("workspace",input("name","Название","Например, добыча")+select("page","Раздел",Object.entries(modules).filter(([id])=>id!=="workspaces").map(([id,m])=>[id,m.title])),"Сохранить")}</div>`,{icon:"plus"})}</div>`;
}
