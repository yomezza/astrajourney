(() => {
  "use strict";
  const V=AstraViews,W=AstraWorld;
  const {X,N,btn,open,field,select,state,badge,starName,fleet,panel}=V;
  const home=W.data.ports[0];

  function mast(app,timeLabel,speed) {
    const d=app.demo.state;
    return `<header class="galaxy-mast">
      <div class="galaxy-brand"><img src="assets/favicon.svg" alt=""><h1>Astra Journey</h1></div>
      <div class="galaxy-account"><span class="game-time">ЭД ${timeLabel(d.pulses)}</span><strong data-balance>${N(d.credits)} кр.</strong>
        ${open("global","","События · "+d.notifications.filter(n=>n.unread).length)}
        ${open("profile","",app.account.name)}${btn("Выйти","logout")}</div>
      </header>
      <section class="simulation" aria-label="Пилот и время">
        <div class="inline">${open("overview","","Сводка")}${open("spaces","","Пространства")}${open("catalog","","Каталог")}
        ${app.account.role==="admin"?open("admin","","Управление"):""}</div>
        <div class="simulation-rate"><span>Тик ${N(d.tick)} · ${N(d.seconds)} с</span>
        ${btn("+1 с","advance",'data-time="1"')}${btn("+10 с","advance",'data-time="10"')}
        ${btn("1×","speed",`data-speed="1" aria-pressed="${speed===1}"`)}
        ${btn("5×","speed",`data-speed="5" aria-pressed="${speed===5}"`)}
        ${btn("Пауза","speed",`data-speed="0" aria-pressed="${speed===0}"`)}${open("testing","","Проверка")}</div>
      </section>`;
  }
  function nav(app) {
    const ship=app.ship;
    const tools=[["ship",ship.id,"Корабль"],["route",ship.id,"Маршрут"],["cargo",ship.id,"Трюм и склады"],
      ["market",app.defaultPort(),"Рынок"],["tasks",ship.id,"Операции"],["research","","Исследования"],["company","","Корпорация"],["portal","","Портал"]];
    return `<nav class="galaxy-tools" aria-label="Инструменты корабля">
      ${tools.map(([type,id,label])=>btn(label,"open",`data-type="${type}" data-id="${X(id)}" aria-pressed="${app.focus===V.key(type,id)}"`)).join("")}</nav>`;
  }

  function roster(app) {
    const s=app.ship,d=app.demo,hull=d.specs(s),location=W.data.sites[s.star].find(site=>site.id===s.object);
    const route=s.job?.type==="route"?`<p class="route-progress">${X(starName(s.star))} → ${X(starName(s.job.to))} · ${N(s.job.until-d.state.seconds)} с</p>`:"";
    return `<aside class="galaxy-fleet" aria-label="Флот">
      <header class="column-title"><h2>Флот</h2><span>${d.state.ships.length}</span></header>
      <section class="active-ship">
        <img src="assets/${X(hull.model)}" alt="${X(hull.name)}">
        <div class="active-heading"><strong>${X(s.name)}</strong>${badge(state(s),s.job?"active":"")}</div>
        <p>${X(hull.name)} · #${s.id}</p>
        <p>${open(W.portIndex.has(W.portKey(s.star,s.object))?"station":location?"site":"system",location?W.portKey(s.star,location.id):s.star,location?.name??starName(s.star),"place-link")}</p>
        ${route}
        ${V.meter("Топливо",s.fuel,hull.fuel,s.fuel<hull.jump_fuel?"danger":"")}
        ${V.meter("Трюм",d.used(s),hull.cargo)}
      </section>
      <div class="fleet-mobile">${field("Корабль",select("ship",d.state.ships.map(s=>[s.id,s.name+" · "+state(s)]),s.id,'data-change="ship"'))}</div>
      ${d.state.ships.length>1?fleet(app):""}
    </aside>`;
  }

  function map(app) {
    const local=app.mapMode==="system";
    const star=W.stars.get(app.focusStar);
    const name=starName(star.id);
    return `<section class="galaxy-map" aria-label="Навигация">
      <header class="map-heading">
        <div class="map-path">${btn("Галактика "+W.galaxyName(W.galaxyOf(star)),"map-galaxy",`aria-pressed="${!local}"`)}
        <span aria-hidden="true">›</span>${btn(name,"system-map",`data-id="${star.id}" aria-pressed="${local}"`)}</div>
        <div class="map-options">${btn("К кораблю","map-home")}${local?"":btn("Порты","overlay",`aria-pressed="${app.overlay==="market"}"`)}</div>
      </header>
      ${V.mapFrame(app.mapMode)}
      <div class="map-legend">${local?
        '<span><i class="dot amber"></i> Активный корабль</span><span><i class="dot"></i> Остальной флот</span>':
        '<span><i class="dot"></i> Флот</span><span><i class="dot amber"></i> Активный корабль и маршрут</span><span>Колесо · масштаб</span>'}
        <span>${local?X(name):N(W.data.stars.filter(s=>W.galaxyOf(s)===W.galaxyOf(star)).length)+" систем"}</span></div>
      </section>`;
  }

  function overview(app) {
    const [type]=app.focus.split(":");
    const hasTool=!["system","site","station"].includes(type);
    return `<div class="galaxy-grid">
      ${roster(app)}
      <div class="galaxy-center ${hasTool?"has-tool":""}">${nav(app)}${type==="overview"?"":map(app)}
        ${hasTool?`<div class="work-panel">${panel(app,app.focus,btn("К карте","close-tool"))}</div>`:""}
      </div>
      <aside class="galaxy-context" aria-label="Контекст карты">
        ${V.searchSystems(app,"system")}
        ${panel(app,app.inspect)}
      </aside>
    </div>`;
  }
  function surface(app,s) {
    return `<div class="walk-shell">${btn("К карте","leave-surface")}${panel(app,V.key("planet",s.id))}</div>`;
  }
  globalThis.AstraGalaxy={mast,overview,surface};
})();
