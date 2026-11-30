(() => {
  "use strict";
  const V=AstraViews,W=AstraWorld,S=AstraSession;
  const {X,N,btn,open,field,select,form,submit,empty,section,table,resource}=V;
  const intent=[
    ["Навигация", [["system","Карта"],["route","Маршрут"],["portal","Портал"],["research","Исследования"]]],
    ["Корабль", [["ship","Корабль и оснащение"],["cargo","Трюм и склады"],["tasks","Планировщик"]]],
    ["Экономика", [["market","Рынок"],["delivery","Договоры доставки"],["profile","Профиль и финансы"],["company","Корпорация"]]],
    ["Связь и поверхность", [["planet","Планетарный режим"],["colonies","Колонии"],["global","Уведомления"],["comms","Чат"],["guide","Руководство"],["ideas","Идеи"]]],
  ];
  const moduleTypes={overview:"Обзор",map:"Карта",fleet:"Корабль",cargo:"Трюм",mining:"Добыча",operations:"Операции",market:"Рынок"};
  const shipModules=new Set(["fleet","cargo","mining"]);
  function login(){
    return `<main class="login-layout"><div class="login-intro"><img src="assets/favicon.svg" alt=""><h1>Astra Journey</h1>
      <p>Выберите тестового пилота или заведите вымышленный профиль. Прогресс сохраняется в этом браузере.</p></div>
      <section class="login-card"><h2>Тестовые пилоты</h2><div class="profile-grid">${S.fixtures.map(a=>
      `<button type="button" data-action="test-login" data-id="${a.id}"><strong>${X(a.name)}</strong><span>${X(a.label)}</span></button>`).join("")}</div></section>
      <section class="login-card"><h2>Свой профиль</h2>
      ${form("account",field("Имя пилота",'<input name="name" autocomplete="username" required maxlength="30">')+
        field("Вымышленный пароль",'<input type="password" name="password" autocomplete="off" required maxlength="128">')+
        '<button type="submit" name="intent" value="login">Войти</button><button type="submit" name="intent" value="register">Зарегистрироваться</button>')}
      </section></main>`;
  }
  function location(app,s){
    const d=app.demo,site=d.visible(s.star).find(obj=>obj.id===s.object);
    const place=site?open(site.kind==="Орбитальная станция"?"station":"site",W.portKey(s.star,site.id),site.name):"";
    return open("system",s.star,W.starName(s.star))+" "+place+
      (s.position_mode==="parked"?open("planet",s.id,`Сектор ${s.visited.sector}`):"");
  }
  function overview(app){
    const s=app.ship,d=app.demo,g=d.state;
    const active=g.ships.filter(ship=>ship.job||ship.task?.status==="running"||ship.task?.status==="paused");
    const assigned=[...app.spaces.items.find(w=>w.id===app.spaces.active).modules];
    return `<div class="briefing"><div><h2>${X(app.account.name)} · бортовой обзор</h2>
      <div class="inline">${location(app,s)}${V.badge(V.state(s),s.job?"active":"")}</div></div>
      <strong>${N(g.credits)} кр.</strong></div>`+
      section("Корабли",table(["Корабль","Положение","Топливо","Свободно"],g.ships.map(ship=>[
        btn(ship.name+" · "+W.hulls.get(ship.type).name+" #"+ship.id,"ship",`data-id="${ship.id}"`),
        location(app,ship),`${N(ship.fuel)} / ${N(d.specs(ship).fuel)}`,N(d.free(ship))+" ед.",
      ])))+
      section("Операции",active.length?active.map(ship=>`<div class="overview-job">
        ${open("tasks",ship.id,ship.name)}<span>${X(ship.task?.reason||ship.task?.phase||V.state(ship))}</span>${ship.job?V.job(app,ship):""}</div>`).join(""):empty("Активных операций нет"))+
      section("Последние события",g.notifications.length?`<ol class="events">${g.notifications.slice(0,4).map(n=>`<li><time>${N(n.at)} с</time>${X(n.text)}</li>`).join("")}</ol>`:empty("Событий пока нет"))+
      (assigned.length?section("Модули пространства",`<div class="inline">${assigned.map(m=>btn(moduleTypes[m.type],"open-pin",`data-id="${m.id}"`)).join("")}</div>`):"");
  }
  function catalog(app){
    const term=(app.ui.catalog||"").toLowerCase();
    const options=intent.flatMap(([group,items])=>items.filter(([,label])=>(group+" "+label).toLowerCase().includes(term)).map(item=>[group,...item]));
    return form("catalog",field("Найти модуль",V.text("q",app.ui.catalog??""))+submit("Найти"))+
      (options.length?table(["Задача","Модуль"],options.map(([group,type,label])=>[X(group),tool(app,type,label)])):empty("Модули не найдены"));
  }
  function tool(app,type,label){
    const id={system:app.focusStar,ship:app.shipId,route:app.shipId,tasks:app.shipId,cargo:app.shipId,market:app.defaultPort(),planet:app.shipId}[type]??"";
    return open(type,id,label);
  }
  function workspaces(app){
    const {spaces,demo:d}=app;
    const current=spaces.items.find(w=>w.id===spaces.active);
    const names=spaces.items.map(w=>[w.id,w.name+(w.id===spaces.default?" · по умолчанию":"")]);
    const shipOptions=[[0,"По выбранному кораблю"],...d.state.ships.map(s=>[s.id,`${s.name} · ${W.hulls.get(s.type).name} #${s.id}`])];
    const availableShip=current.shipId===0||!!d.ship(current.shipId);
    return form("space-switch",field("Пространство",select("id",names,current.id))+submit("Открыть"))+
      form("space-name",field("Название",`<input name="name" value="${X(current.name)}" maxlength="64" required>`)+submit("Переименовать"))+
      form("space-ship",field("Корабль пространства",select("ship",shipOptions,availableShip?current.shipId:0))+submit("Сохранить привязку"))+
      (availableShip?"":'<p class="restriction">Ранее привязанный корабль недоступен. Выберите другой корабль.</p>')+
      `<div class="inline">${btn("Создать","space-create","",spaces.items.length>=10?"Лимит 10 пространств":"")}
      ${btn("Дублировать","space-copy","",spaces.items.length>=10?"Лимит 10 пространств":"")}
      ${btn("По умолчанию","space-default")}${btn("Выше","space-order",'data-delta="-1"')}${btn("Ниже","space-order",'data-delta="1"')}
      ${btn("Удалить","space-remove","",spaces.items.length<=1?"Последнее пространство":"")}</div>`+
      section(`Закреплено ${current.modules.length} / 16`,(current.modules.length?table(["Модуль","Привязка",""],current.modules.map(m=>[
        btn(moduleTypes[m.type],"open-pin",`data-id="${m.id}"`),
        X(m.shipId?(d.ship(m.shipId)?.name??"Корабль недоступен")+" #"+m.shipId:shipModules.has(m.type)?"Корабль пространства":"—"),
        btn("Убрать","remove-pin",`data-id="${m.id}"`),
      ])):empty("Закреплённых модулей нет"))+
      form("pin",field("Модуль",select("type",Object.entries(moduleTypes)))+field("Привязка",select("ship",shipOptions,0))+submit("Закрепить",current.modules.length>=16?"Лимит 16 модулей":"")));
  }
  function research(app){
    const s=app.ship,d=app.demo,star=W.stars.get(s.star);
    const discovered=d.state.discoveries[star.id];
    const remaining=d.state.known.has(star.id)?0:W.data.sites[star.id].length-(d.state.scanned[star.id]??0);
    const disabled=d.state.known.has(star.id)?"Система уже изучена":s.job?"Корабль занят":s.position_mode==="parked"?"Сначала вернитесь на корабль":"";
    return `<div class="inline">${open("system",star.id,W.starName(star.id))}
      ${V.badge(remaining?d.state.scanned[star.id]?"Изучается":"Не изучена":"Изучена")}</div>`+
      (remaining?`<p>Осталось объектов ${N(remaining)} · ${N(remaining*d.specs(s).scan_seconds)} с. Начало исследования — 10 кр.</p>
        <div class="inline">${btn(s.pausedScan?"Возобновить":"Начать сканирование","scan",`data-id="${s.id}"`,disabled)}${s.job?.type==="scan"?btn("Приостановить","scan-pause",`data-id="${s.id}"`):""}</div>`:"")+
      (discovered?section("Имена открытий",table(["Объект","Право имени"],[["system","Система"],...W.data.sites[star.id].filter(o=>o.details).map(o=>[o.id,o.name])].map(([id,label])=>[
        X(W.objectName(star.id,id,label)),discovered[id]==="available"&&!d.state.names[W.portKey(star.id,id)]?
          form("discovery-name",field("Имя",'<input name="name" required maxlength="48">')+submit("Дать имя"),`data-star="${star.id}" data-id="${id}"`):"Имя уже присвоено",
      ]))):"")+
      section("Известные системы",table(["Система","Источник"],[...d.state.known].map(id=>[
        open("system",id,W.starName(id)),d.state.purchased.has(id)?"Купленные сведения":d.state.discoveries[id]?"Собственное открытие":"Бортовой атлас",
      ])))+
      section("Рынок разведданных",open("market",app.defaultPort(),"Открыть предложения"));
  }
  function testing(app){
    return `<p>Выбор ситуации заменяет сохранение текущего пилота после подтверждения.</p>`+
      form("scenario",field("Стартовая ситуация",select("scenario",W.scenarios.map(([id,label])=>[id,label]),app.demo.state.scenario))+submit("Подготовить"))+
      `<div class="inline">${btn("Изменить цену льда","fixture-price")}${btn("Прервать следующую отправку чата","fixture-chat")}${btn("Истечь сессии","expire-session")}</div>`;
  }
  function deliveries(app){
    const d=app.demo,s=app.ship,account=app.account.id;
    const opts=W.data.ports.map(id=>W.portIndex.get(W.portKey(id,"station"))).filter(Boolean);
    const orderRows=d.state.deliveries.map(row=>{
      const owner=row.owner===account,carrier=row.carrier===account;
      const attr=`data-id="${X(row.id)}"`,status={open:"Открыт",carrying:"В пути",bot:"У перевозчика",completed:"Завершён",cancelled:"Отменён"}[row.status];
      const from=W.portIndex.get(row.from),to=W.portIndex.get(row.to);
      return [open("station",row.from,from.name)+" → "+open("station",row.to,to.name),X(resource(row.resource))+" ×"+N(row.quantity),
        `${N(row.reward)} / ${N(row.collateral)} кр.`,X(status)+" · "+N(Math.max(0,row.deadline-d.state.seconds))+" с",
        row.status==="open"?(owner?btn("Отменить","delivery-action",attr+' data-intent="cancel"')+btn("Поручить перевозчику","delivery-action",attr+' data-intent="bot"'):
        btn("Принять","delivery-action",attr+' data-intent="accept"',d.dock(s)!==row.from?"Состыкуйтесь у отправителя":"")):
        row.status==="carrying"&&carrier?btn("Сдать груз","delivery-action",attr+' data-intent="finish"',d.dock(s)!==row.to?"Состыкуйтесь в порту назначения":""):""];
    });
    const integer=(title,name,initial)=>field(title,`<input name="${name}" min="1" value="${initial}" type="number" required>`);
    return `<p>Перевозчик · ${X(s.name)}. При принятии удерживается обеспечение, при сдаче груза возвращается с вознаграждением.</p>`+
      section("Договоры",orderRows.length?table(["Маршрут","Груз","Награда / обеспечение","Статус и срок",""],orderRows):empty("Договоров нет"))+
      section("Создать договор",form("delivery-create",field("Порт назначения",select("port",opts.map(p=>[p.key,p.name]),opts[1]?.key))+
        field("Ресурс со склада",select("resource",[...W.resources.values()].map(r=>[r.id,r.name]),"iron"))+integer("Единицы","qty",3)+
        integer("Награда, кр.","reward",25)+integer("Обеспечение, кр.","collateral",30)+integer("Срок, ч","hours",12)+
        submit("Создать",d.dock(s)?"":"Состыкуйтесь у отправителя")));
  }
  function portal(app){
    const p=app.demo.state.portal,s=app.ship,here=W.galaxyOf(W.stars.get(s.star));
    const to=here==="edem"?"asterion":"edem",near=W.frontier?.cores[here].includes(s.star)||s.star===W.frontier?.entry;
    return `<p>Корабль «${X(s.name)}» · ${W.galaxyName(here)} · ${X(W.starName(s.star))}</p>
      <p>${p.active?"Портал готов":`До активации · ${N(p.required-p.contributed)} кр.`}</p>`+
      (!p.active?form("portal-contribute",field("Сумма",'<input type="number" name="qty" min="1" value="50" required>')+submit("Внести кредиты")):"")+
      (p.active&&!near?`<p class="restriction">Прибудьте к ядру галактики. ${open("system",W.frontier.cores[here][0],"Показать систему")}</p>`:"")+
      btn("Перейти · "+W.galaxyName(to),"portal-travel",`data-to="${to}"`,p.active&&near?"":"Нужен активный портал и корабль у ядра");
  }
  const extra={overview:["Сводка",overview],catalog:["Каталог модулей",catalog],spaces:["Рабочие пространства",workspaces],research:["Исследования",research],portal:["Портал",portal],delivery:["Договоры доставки",deliveries],testing:["Проверка сценариев",testing]};
  function descriptor(app,type){
    return extra[type]?[extra[type][0],app.account.name,extra[type][1](app)]:globalThis.AstraSocial?.descriptor(app,type);
  }
  globalThis.AstraModules={login,overview,tool,descriptor,moduleTypes,shipModules};
})();
