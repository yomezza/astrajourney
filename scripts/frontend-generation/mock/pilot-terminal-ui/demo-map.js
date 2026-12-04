import { systems, resources } from "./demo-data.js";
import { btn, iconBtn, go, glyph, esc, facts, label, panel, fmt, meter, thumb, item, credits } from "./demo-ui.js";

function stars(count, seed) {
  const dots = [];
  let n = seed;
  const rand = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  for (let i=0;i<count;i++) {
    const x = rand()*1000, y = rand()*560, radius = .32+rand()*1.08, alpha = .19+rand()*.63;
    dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(2)}" opacity="${alpha.toFixed(2)}"/>`);
  }
  return dots.join("");
}

const mapStars = stars(188,37);
const spaceDust = stars(155,319);
const systemOrbits = [
  [75,43],[127,74],[191,111],[258,150],[333,195],[420,249],[503,297]
];
const lanes = [[0,1],[0,2],[0,3],[1,3],[2,3]];
const sysBackground = () => `<svg class="map-drawing" viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true">
  <g fill="#b9c9e8">${mapStars}</g>
  <g stroke="#90a5ca" stroke-width=".8" fill="none" transform="rotate(-10 460 284)">
    ${systemOrbits.map(([a,b],i)=>`<ellipse cx="460" cy="284" rx="${a}" ry="${b}" opacity="${i===3?.28:.16}"${i===4?' stroke-dasharray="2 7"':""}/>`).join("")}
  </g><g stroke="#849bbd" stroke-width=".7" opacity=".13"><path d="M0 280H1000M460 0v560" stroke-dasharray="3 7"/></g>
</svg>`;
const galaxyBackground = () => `<svg class="map-drawing" viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true"><g fill="#b9c9e8">${mapStars}</g>
  <g fill="#a8a7e8" opacity=".6" transform="rotate(-15 550 280) translate(68 34) scale(.87)">${spaceDust}</g>
  <g fill="none" stroke="#90a5ca" stroke-width="1" opacity=".4">
  ${lanes.map(([a,b])=>`<path d="M${systems[a].x*10} ${systems[a].y*5.6}L${systems[b].x*10} ${systems[b].y*5.6}" stroke-dasharray="4 5"/>`).join("")}</g></svg>`;

function mapNode(node, selected, galactic, isLocation, showLabel) {
  const appearance = galactic ? "galaxy-node" : `node-${node.kind}`;
  return `<button type="button" class="map-node ${appearance} tone-${node.color} ${selected?"selected":""}" style="--x:${node.x}%;--y:${node.y}%;" data-action="${galactic?"select-system":"select-object"}" data-value="${node.id}" aria-pressed="${selected}" aria-label="${esc(node.name)}">
    <span class="node-marker">${isLocation?`<span class="ship-beacon">${glyph("ship")}</span>`:""}</span>${showLabel || selected || isLocation ? `<span class="node-label">${esc(node.name)}</span>`:""}
  </button>`;
}

export function mapView(c, galactic=false) {
  const entries = galactic ? systems : c.system.objects;
  const mapType = galactic ? "Галактическая карта" : "Орбитальная карта";
  const selected = galactic ? c.ui.galaxySelection : c.current.id;
  const illustration = galactic ? galaxyBackground() : sysBackground();
  const activeSystem = systems.find(x=>x.id===c.ui.galaxySelection) ?? systems[0];
  const selection = galactic ? galaxyInfo(c,activeSystem) : objectInfo(c);
  const title = galactic ? c.s.galaxy : c.system.name;
  const navigationLine = galactic ? "Галактическая карта" : c.s.galaxy + " / " + c.system.region;
  return `<div class="game-heading">
    <div><p class="eyebrow">${glyph(galactic?"galaxy":"orbit")}${esc(navigationLine)}</p><h1>${esc(title)}</h1></div>
    <div class="heading-actions">${galactic?btn("Карта текущей системы","current-system","",{icon:"orbit"}):go("Галактическая карта","galaxy",{icon:"galaxy"})}</div>
  </div>
  <div class="bridge">
    <div class="map-column">
      <section class="panel map-panel" aria-label="${mapType}">
        <header class="map-header"><span>${glyph(galactic?"galaxy":"orbit")}${mapType}</span><div class="map-tools">
          ${iconBtn("Подписи объектов","eye","labels","",{active:c.s.settings.labels})}
          ${iconBtn("Уменьшить","minus","zoom","-1",{disabled:c.ui.zoom<=1})}
          ${iconBtn("Увеличить","plus","zoom","1",{disabled:c.ui.zoom>=1.6})}
          ${iconBtn("Вместить карту","expand","zoom","0")}
        </div></header>
        <div class="space-map ${galactic?"galactic":""}">
          <div class="map-plane" style="--zoom:${c.ui.zoom}">
            ${illustration}
            ${entries.map(node=>mapNode(node,node.id===selected,galactic,node.id===(galactic?c.ship.system:c.ship.location),c.s.settings.labels)).join("")}
          </div>
        </div>
        <div class="map-foot"><div class="map-legend"><span><i class="legend-star"></i>Звезда</span><span><i class="legend-world"></i>${galactic?"Система":"Планета"}</span><span>${glyph(galactic?"route":"station")}${galactic?"Гиперкоридор":"Станция"}</span><span>${glyph("ship")}Мой корабль</span></div><label class="map-select"><span class="visually-hidden">${galactic?"Выбрать систему":"Выбрать объект"}</span><select data-select="${galactic?"select-system":"select-object"}">${entries.map(x=>`<option value="${x.id}"${x.id===selected?" selected":""}>${esc(x.name)}</option>`).join("")}</select></label></div>
      </section>
      ${overview(c)}
    </div>
    <aside class="bridge-side" aria-label="Объект и корабль">${selection}${shipOverview(c)}</aside>
  </div>`;
}

function objectInfo(c) {
  const o = c.current;
  const atTarget = o.id===c.ship.location;
  const info = [["Орбита",o.distance?fmt(o.distance)+" а. е.":"Центр системы"],["Система",c.system.name]];
  if (o.kind==="garden") info.push(["Посадка","Доступна"]);
  if (o.resource) info.push(["Месторождение",resources[o.resource].name]);
  const actions = [
    btn(atTarget?"Корабль уже здесь":"Проложить маршрут","route",o.id,{icon:"route",cls:"primary wide",disabled:atTarget||!!c.s.travel||o.kind==="star"}),
    o.kind==="garden"?go("Поверхность планеты","colonies",{icon:"planet",cls:"wide"}):"",
    o.kind==="station"?btn("Услуги станции","open-station",o.id,{icon:"station",cls:"wide"}):"",
    o.resource&&o.kind!=="garden"?go("К месторождениям","mining",{icon:"pick",cls:"wide"}):"",
    o.id==="nox-hole"?go("Портал Эдема","portal",{icon:"portal",cls:"wide"}):""
  ].join("");
  return `<section class="panel selected-card">
    <header class="selection-top"><span class="eyebrow">${glyph("scan")}Выбранный объект</span>${iconBtn("Закрепить объект","pin","pin",o.id,{active:c.s.pin.includes(o.id)})}</header>
    ${thumb(o.asset,"","object-hero")}
    <div class="selected-copy"><h2>${esc(o.name)}</h2>${label(o.type,"cyan")}<p>${esc(o.description)}</p>${facts(info)}</div>
    <div class="panel-actions">${actions}</div>
  </section>`;
}

function galaxyInfo(c, system) {
  const here = system.id===c.ship.system;
  return `<section class="panel selected-card">
    <header class="selection-top"><span class="eyebrow">${glyph("galaxy")}Выбранная система</span></header>
    ${thumb(system.objects[0].asset,"","object-hero")}
    <div class="selected-copy"><h2>${esc(system.name)}</h2>${label(system.risk,"cyan")}${facts([["Регион",system.region],["Тип звезды",system.star],["Объекты",system.objects.length]])}</div>
    <div class="panel-actions">${btn("Открыть карту системы","view-system",system.id,{icon:"orbit",cls:"wide"})}
    ${btn("Гиперпереход","jump",system.id,{icon:"route",cls:"primary wide",disabled:here||!!c.s.travel})}</div>
  </section>`;
}

function shipOverview(c) {
  const activity = c.s.travel ? "В полёте" : c.s.mining ? "Добыча" : c.docked ? "Состыкован" : "На орбите";
  return panel("Активный корабль",`<div class="ship-mini">
    <div class="ship-mini-head"><div><h3>${c.spec.name}</h3><p>${c.spec.role}</p></div><img src="assets/${c.spec.asset}" alt=""></div>
    ${label(activity,c.docked?"green":"amber")}
    ${meter("Топливо",c.ship.fuel,c.spec.fuel,"amber")}${meter("Трюм",c.used,c.capacity,"cyan")}
    ${go("Управление кораблём","ship",{cls:"wide",icon:"ship"})}
  </div>`,{icon:"ship",cls:"ship-mini-panel"});
}

export function taskStatus(status) {
  return {running:["Выполняется","amber"],queued:["В очереди","muted"],paused:["На паузе","cyan"],done:["Завершена","green"]}[status];
}

function overview(c) {
  const pending = c.s.tasks.filter(t=>t.status!=="done").slice(0,3);
  const latest = c.s.notices.slice(0,2);
  return `<div class="under-map">
    ${panel("План полёта",`<div class="quick-list">${(c.s.travel ? [`<div>${item(c.s.travel.name,"Корабль в пути","route","amber")}${label("В полёте","amber")}</div>`] : []).join("")}
    ${pending.map(t=>`<div>${item(t.name,t.target,"clock",t.status==="running"?"amber":"")}${label(...taskStatus(t.status))}</div>`).join("") || '<p class="subtle">Очередь свободна</p>'}</div>`,
    {icon:"clock",extra:go("Все задачи","tasks",{cls:"text-btn"})})}
    ${panel("Журнал событий",`<div class="quick-list">${latest.map(n=>`<div>${btn(n.name,"notice",n.id,{icon:n.icon,cls:"event-link"})}<time>${n.time}</time></div>`).join("")}</div>`,
    {icon:"radio",extra:go("Журнал","notifications",{cls:"text-btn"})})}
  </div>`;
}
