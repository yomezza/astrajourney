"use strict";

const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const el = (id) => document.getElementById(id);
const numbers = new Intl.NumberFormat("ru-RU");
const units = (amount) => `${numbers.format(amount)} ед.`;
const credits = (amount) => `${numbers.format(amount)} ₡`;
const signedCredits = (amount) => `${amount < 0 ? "−" : "+"}${credits(Math.abs(amount))}`;

const objects = {
  gas: { name: "Газовый гигант", description: "Планета с системой колец", glyph: "orbit", file: "object-gas.svg" },
  asteroids: { name: "Астероидное поле", description: "Месторождение руды и минералов", glyph: "moon", file: "object-asteroids.svg" },
  ice: { name: "Ледяное поле", description: "Скопление ледяных астероидов", glyph: "snow", file: "object-ice-field.svg" },
  star: { name: "Звезда класса G", description: "Жёлтая звезда главной последовательности", glyph: "star", file: "object-star-g.svg" },
  blackHole: { name: "Чёрная дыра", description: "Гравитационный объект с аккреционным диском", glyph: "black-hole", file: "object-black-hole.svg" },
  atlas: { name: "Atlas", description: "Грузовой корабль", glyph: "ship", file: "atlas.svg" }
};

const resources = [
  { id: "as-14", name: "Астероид А-14", resource: "Железная руда", amount: 1240, glyph: "moon", object: "asteroids" },
  { id: "ice-7", name: "Ледяное поле Л-07", resource: "Водяной лёд", amount: 896, glyph: "snow", object: "ice" },
  { id: "as-23", name: "Астероид А-23", resource: "Медная руда", amount: 72, glyph: "moon", object: "asteroids" },
  { id: "as-41", name: "Астероид А-41", resource: "Кремний", amount: 0, glyph: "gem", object: "asteroids" },
  { id: "ice-9", name: "Ледяное поле Л-09", resource: "Водяной лёд", amount: 210, glyph: "snow", object: "ice" },
  { id: "as-52", name: "Астероид А-52", resource: "Никелевая руда", amount: 380, glyph: "moon", object: "asteroids" }
];

const operations = [
  { id: "op-52", name: "Продажа железной руды", date: "04 дек., 18:42", amount: 3240, balance: 18620, glyph: "wallet" },
  { id: "op-51", name: "Оплата стыковки", date: "04 дек., 16:15", amount: -240, balance: 15380, glyph: "orbit" },
  { id: "op-50", name: "Награда за контракт", date: "03 дек., 21:06", amount: 1400, balance: 15620, glyph: "check" },
  { id: "op-49", name: "Покупка топлива", date: "03 дек., 17:20", amount: -680, balance: 14220, glyph: "wallet" },
  { id: "op-48", name: "Продажа водяного льда", date: "02 дек., 18:24", amount: 470, balance: 14900, glyph: "snow" },
  { id: "op-47", name: "Ремонт корабля", date: "02 дек., 12:00", amount: -760, balance: 14430, glyph: "alert" }
];

const resourceStatus = {
  available: "Доступно",
  limited: "Мало",
  depleted: "Исчерпано"
};

function statusOf({ amount }) {
  if (amount === 0) return "depleted";
  return amount < 100 ? "limited" : "available";
}

const tables = {
  mining: {
    title: "Добыча", subtitle: "Ресурсы в текущем секторе", glyph: "pick", rows: resources,
    filters: { all: "Все ресурсы", available: "Доступные", limited: "Мало", depleted: "Исчерпанные" },
    filterMatch: (row, filter) => statusOf(row) === filter
  },
  finance: {
    title: "История финансов", subtitle: "Движение кредитов", glyph: "wallet", rows: operations,
    filters: { all: "Все операции", income: "Доходы", expense: "Расходы" },
    filterMatch: (row, filter) => filter === (row.amount > 0 ? "income" : "expense")
  }
};

const components = {
  tables: {
    title: "Таблицы", description: "Ресурсы, операции и статусы в игровых модулях.", glyph: "table",
    modes: { filled: "С записями", loading: "Загрузка", empty: "Пусто", error: "Ошибка" },
    render: renderTables
  },
  buttons: {
    title: "Кнопки", description: "Действия игрока с разным приоритетом.", glyph: "button",
    modes: { normal: "Обычное", hover: "Наведение", focus: "Фокус", loading: "Выполняется", disabled: "Недоступно" },
    render: renderButtons
  },
  menu: {
    title: "Контекстное меню", description: "Действия с выбранным игровым объектом.", glyph: "menu",
    modes: { opened: "Открыто", closed: "Закрыто", restricted: "Часть действий недоступна" },
    render: renderMenu
  },
  objects: {
    title: "Голограммы", description: "Игровые SVG в карточке и на крупном плане.", glyph: "orbit",
    modes: { card: "Карточка", expanded: "Крупный план" },
    render: renderObject
  }
};

const buttonSamples = [
  { key: "primary", name: "Основная", context: "Начать игровой цикл", label: "Начать добычу", glyph: "pick" },
  { key: "secondary", name: "Вторичная", context: "Открыть связанный экран", label: "К маршруту", glyph: "orbit" },
  { key: "quiet", name: "Текстовая", context: "Показать подробности", label: "Подробнее", glyph: "eye" },
  { key: "danger", name: "Опасная", context: "Завершить текущий цикл", label: "Остановить", glyph: "close" }
];

const menuDemoRow = { ...resources[0], id: "demo-asteroid" };
const pageSize = 4;
const previews = el("previews");
const dialog = el("detail-dialog");
const popup = document.createElement("div");
popup.className = "context-menu";
popup.id = "row-menu";
popup.setAttribute("popover", "manual");
popup.setAttribute("role", "menu");
popup.setAttribute("aria-label", "Действия с записью");
document.body.append(popup);

let currentComponent = "tables";
let selectedObject = "gas";
let device = "desktop";
let comparing = false;
let examples = freshExamples();
let popupTarget;
let inlineActive;
let dialogAction;

function freshExamples() {
  const table = (mode) => ({ mode, type: "mining", page: 0, filter: "all", sort: "none", pinned: new Set(), hidden: new Set(), feedback: "" });
  const button = (mode) => ({ mode, pending: "", feedback: "" });
  const menu = (mode) => ({ mode, open: mode !== "closed", pinned: false, removed: false, feedback: "" });
  return {
    tables: [table("filled"), table("empty")],
    buttons: [button("normal"), button("focus")],
    menu: [menu("opened"), menu("restricted")],
    objects: [{ mode: "card", object: "gas" }, { mode: "expanded", object: "atlas" }]
  };
}

function options(items, selected) {
  return Object.entries(items).map(([key, label]) => `<option value="${key}"${key === selected ? " selected" : ""}>${label}</option>`).join("");
}

function choice(action, value, label, active) {
  return `<button type="button" data-action="${action}" data-value="${value}" data-focus="${action}-${value}" aria-pressed="${active}">${label}</button>`;
}

function segmented(action, label, items, selected) {
  return `<div class="segmented" role="group" aria-label="${label}">${Object.entries(items)
    .map(([value, name]) => choice(action, value, name, value === selected)).join("")}</div>`;
}

function selectControl(action, label, items, selected) {
  return `<label>${label}<select data-action="${action}" data-focus="${action}">${options(items, selected)}</select></label>`;
}

function previewMarkup(index) {
  const component = components[currentComponent];
  const example = examples[currentComponent][index];
  const compareLabel = comparing ? `<span class="variant-label">Вариант ${index === 0 ? "А" : "Б"}</span>` : "";
  const variants = {
    tables: () => segmented("type", "Игровой модуль", { mining: "Добыча", finance: "История финансов" }, example.type),
    objects: () => selectControl("object", "Объект", Object.fromEntries(Object.entries(objects).map(([key, item]) => [key, item.name])), example.object)
  };
  return `<article class="preview" data-lane="${index}" aria-label="${comparing ? `Вариант ${index === 0 ? "А" : "Б"}` : "Предпросмотр"}">
    <div class="preview-controls">
      ${compareLabel}
      ${variants[currentComponent]?.() ?? ""}
      ${selectControl("mode", "Состояние", component.modes, example.mode)}
    </div>
    ${component.render(example, index)}
  </article>`;
}

function updateWidth() {
  el("viewport-icon").setAttribute("href", `#i-${device}`);
  const width = Math.round(previews.firstElementChild?.getBoundingClientRect().width || 0);
  el("viewport-label").textContent = `${width} px`;
}

function renderPreviews() {
  closePopup();
  inlineActive = undefined;
  previews.classList.toggle("is-comparing", comparing);
  previews.innerHTML = [0, ...(comparing ? [1] : [])].map(previewMarkup).join("");
  updateWidth();
}

function focusInLane(index, key) {
  if (!key) return;
  previews.querySelector(`[data-lane="${index}"] [data-focus="${key}"]`)?.focus({ preventScroll: true });
}

function renderLane(index, focusKey) {
  closePopup();
  previews.querySelector(`[data-lane="${index}"]`).outerHTML = previewMarkup(index);
  focusInLane(index, focusKey);
}

function setComponent(key) {
  currentComponent = key;
  const component = components[key];
  el("component-title").textContent = component.title;
  el("component-description").textContent = component.description;
  el("component-icon").innerHTML = icon(component.glyph);
  for (const button of el("component-nav").querySelectorAll("button")) {
    if (button.dataset.component === key) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  }
  renderPreviews();
}

function setHero(key) {
  selectedObject = key;
  const object = objects[key];
  el("hero-name").textContent = object.name;
  el("hero-description").textContent = object.description;
  el("hero-image").src = `assets/${object.file}`;
  for (const button of el("object-picks").querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.object === key));
  }
}

function setDevice(key) {
  device = key;
  el("canvas").dataset.device = key;
  for (const button of el("devices").querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.device === key));
  }
  updateWidth();
}

function tableControls(example) {
  const table = tables[example.type];
  return `<div class="table-filter">
    <select class="control filter-select" aria-label="Фильтр записей" data-action="filter" data-focus="filter"${example.mode !== "filled" ? " disabled" : ""}>${options(table.filters, example.filter)}</select>
    <svg class="icon filter-chevron" aria-hidden="true"><use href="#i-chevron"/></svg>
  </div>`;
}

function visibleRows(example) {
  const table = tables[example.type];
  const rows = table.rows.filter((row) => !example.hidden.has(row.id)
    && (example.filter === "all" || table.filterMatch(row, example.filter)));
  return rows.sort((a, b) => {
    const pinOrder = Number(example.pinned.has(b.id)) - Number(example.pinned.has(a.id));
    if (pinOrder || example.sort === "none") return pinOrder;
    return example.sort === "ascending" ? a.amount - b.amount : b.amount - a.amount;
  });
}

function renderTables(example) {
  const table = tables[example.type];
  const rows = visibleRows(example);
  let content = "";
  switch (example.mode) {
    case "filled":
      content = rows.length ? renderTableRows(example, rows) : tableNotice("filtered", example);
      break;
    case "loading":
      content = `<div class="loading-table" aria-label="Загрузка записей" aria-busy="true">
        <span class="sr-only">Загрузка записей</span>${Array.from({ length: 4 }, () =>
          '<div class="skeleton-row" aria-hidden="true"><span></span><span></span><span></span><span></span></div>').join("")}
      </div>`;
      break;
    default:
      content = tableNotice(example.mode, example);
  }
  return `<div class="module-card">
    <div class="module-header">
      <div class="module-heading"><span class="module-icon">${icon(table.glyph)}</span>
        <div><h3>${table.title}</h3><p>${table.subtitle}</p></div>
      </div>
      ${tableControls(example)}
    </div>
    ${content}
    ${example.feedback ? `<div class="table-footer">${example.feedback}</div>` : ""}
  </div>`;
}

function tableNotice(mode, example) {
  const emptyText = example.type === "mining" ? "В секторе пока нет записей о ресурсах." : "В истории пока нет операций.";
  const notices = {
    empty: { glyph: "empty", title: "Пока нет записей", text: emptyText },
    filtered: { glyph: "filter", title: "Нет подходящих записей", text: "Измените фильтр или верните скрытые записи.", action: "restore", label: "Показать все" },
    error: { glyph: "alert", title: "Не удалось загрузить записи", text: "Попробуйте обновить список.", action: "retry", label: "Повторить" }
  };
  const entry = notices[mode];
  return `<div class="state-area">${icon(entry.glyph)}<strong>${entry.title}</strong><p>${entry.text}</p>
    ${entry.action ? `<button type="button" class="control" data-action="${entry.action}" data-focus="${entry.action}">${entry.label}</button>` : ""}
  </div>`;
}

function renderTableRows(example, rows) {
  const mining = example.type === "mining";
  const pages = Math.ceil(rows.length / pageSize);
  const page = Math.min(example.page, pages - 1);
  const start = page * pageSize;
  const rowMarkup = rows.slice(start, start + pageSize).map((row) => {
    const primary = `<td role="cell" class="primary-cell"><span class="row-primary">
      <span class="row-glyph${row.glyph === "snow" ? " icy" : ""}">${icon(row.glyph)}</span>
      <span>${row.name}</span>${example.pinned.has(row.id) ? `<span aria-label="Закреплено" title="Закреплено">${icon("pin")}</span>` : ""}
    </span></td>`;
    const status = mining ? statusOf(row) : "";
    const cells = mining
      ? `${primary}<td role="cell" class="resource-cell"><span class="resource-label">${row.resource}</span></td>
         <td role="cell" class="amount">${units(row.amount)}</td>
         <td role="cell" class="balance"><span class="status ${status}">${resourceStatus[status]}</span></td>`
      : `<td role="cell" class="date-cell">${row.date}</td>${primary}
         <td role="cell" class="amount ${row.amount > 0 ? "positive" : "negative"}">${signedCredits(row.amount)}</td>
         <td role="cell" class="balance">${credits(row.balance)}</td>`;
    return `<tr role="row">${cells}
      <td role="cell" class="action-cell"><button type="button" class="icon-button subtle" aria-label="Действия: ${row.name}" aria-haspopup="menu" aria-expanded="false" aria-controls="row-menu"
        data-action="popup" data-row="${row.id}" data-focus="row-${row.id}">${icon("more")}</button></td>
    </tr>`;
  }).join("");

  return `<table class="game-table ${example.type}" role="table" aria-label="${tables[example.type].title}">
    <thead role="rowgroup"><tr role="row">${mining
      ? '<th role="columnheader" scope="col">Объект</th><th role="columnheader" scope="col">Ресурс</th>'
      : '<th role="columnheader" scope="col">Дата</th><th role="columnheader" scope="col">Операция</th>'}
      <th role="columnheader" scope="col" class="amount" aria-sort="${example.sort}"><button type="button" class="sort-button" data-action="sort" data-focus="sort">${mining ? "Доступно" : "Изменение"}${icon("sort")}</button></th>
      <th role="columnheader" scope="col" class="balance">${mining ? "Статус" : "Баланс"}</th>
      <th role="columnheader" scope="col" class="action-cell"><span class="sr-only">Действия</span></th>
    </tr></thead><tbody role="rowgroup">${rowMarkup}</tbody>
  </table>
  <div class="table-footer">
    <span>${start + 1}–${Math.min(start + pageSize, rows.length)} из ${rows.length}</span>
    <div class="pagination" aria-label="Страницы">
      <button type="button" class="icon-button subtle previous" aria-label="Предыдущая страница" data-action="page" data-value="-1" data-focus="previous"${page === 0 ? " disabled" : ""}>${icon("chevron")}</button>
      <span>${page + 1} / ${pages}</span>
      <button type="button" class="icon-button subtle" aria-label="Следующая страница" data-action="page" data-value="1" data-focus="next"${page + 1 === pages ? " disabled" : ""}>${icon("chevron")}</button>
    </div>
  </div>`;
}

function renderButtons(example) {
  return `<div class="module-card button-module"><ul class="button-samples">
    ${buttonSamples.map((sample) => {
      const loading = example.mode === "loading" || example.pending === sample.key;
      const disabled = example.mode === "disabled" || loading;
      const style = example.mode === "hover" ? " sim-hover" : example.mode === "focus" ? " sim-focus" : "";
      return `<li><div><p class="sample-name">${sample.name}</p><p class="sample-context">${sample.context}</p></div>
        <button type="button" class="control sample-button ${sample.key}${style}${loading ? " is-loading" : ""}"
          data-action="button" data-value="${sample.key}" data-focus="button-${sample.key}"${disabled ? " disabled" : ""}>
          ${loading ? '<span class="spinner" aria-hidden="true"></span>Выполняется…' : `${icon(sample.glyph)}${sample.label}`}
        </button>
      </li>`;
    }).join("")}
  </ul><p class="demo-feedback">${example.feedback || "Выберите действие, чтобы проверить отклик."}</p></div>`;
}

function menuItems({ pinned, disabled, table }) {
  return `<button type="button" role="menuitem" tabindex="-1" data-action="menu-detail">${icon("eye")}Открыть сведения</button>
    <button type="button" role="menuitem" tabindex="-1" data-action="menu-pin">${icon("pin")}${pinned ? "Открепить" : "Закрепить"}</button>
    <span class="menu-divider" role="separator"></span>
    <button type="button" role="menuitem" tabindex="-1" class="menu-danger" data-action="menu-remove"${disabled ? " disabled" : ""}>${icon("trash")}${table ? "Скрыть запись" : "Убрать из списка"}</button>`;
}

function renderMenu(example, index) {
  return `<div class="module-card menu-module">
    <div class="menu-preview-header"><div><h3>${example.removed ? "Объект скрыт" : menuDemoRow.name}</h3><p>${menuDemoRow.resource}${example.pinned && !example.removed ? " · Закреплено" : ""}</p></div>
      ${example.removed
        ? '<button type="button" class="control" data-action="menu-restore" data-focus="menu-restore">Вернуть</button>'
        : `<button type="button" class="control" data-action="demo-menu" data-focus="demo-menu" aria-haspopup="menu" aria-controls="demo-menu-${index}" aria-expanded="${example.open}">${icon("more")}Действия</button>`}
    </div>
    <div class="menu-stage"><div id="demo-menu-${index}" class="context-menu" role="menu" aria-label="Действия с объектом"${!example.open || example.removed ? " hidden" : ""}>
      ${menuItems({ pinned: example.pinned, disabled: example.mode === "restricted", table: false })}
    </div></div>
    <p class="demo-feedback">${example.feedback || "Меню действий для выбранного объекта."}</p>
  </div>`;
}

function renderObject(example) {
  const object = objects[example.object];
  return `<div class="module-card object-module"><div class="object-layout${example.mode === "expanded" ? " is-expanded" : ""}">
    <div class="object-stage"><img src="assets/${object.file}" alt="Голограмма: ${object.name}" width="900" height="560"></div>
    <div class="object-info"><h3>${object.name}</h3><p>${object.description}</p>
      <button type="button" class="control" data-action="object-detail" data-focus="object-detail">${icon("eye")}Открыть сведения</button>
    </div>
  </div></div>`;
}

function announce(message) {
  el("announcement").textContent = message;
}

function positionPopup() {
  if (!popupTarget) return;
  const anchor = popupTarget.trigger.getBoundingClientRect();
  const bounds = popup.getBoundingClientRect();
  const edge = 8;
  const availableWidth = document.documentElement.clientWidth;
  const availableHeight = document.documentElement.clientHeight;
  const left = Math.max(edge, Math.min(anchor.right - bounds.width, availableWidth - bounds.width - edge));
  const below = anchor.bottom + 5;
  const above = anchor.top - bounds.height - 5;
  const top = below + bounds.height <= availableHeight - edge ? below : Math.max(edge, above);
  popup.style.left = `${left}px`;
  popup.style.top = `${top}px`;
}

function openPopup(trigger, index) {
  const openingSame = popupTarget?.trigger === trigger;
  closePopup();
  if (openingSame) return;
  const example = examples.tables[index];
  const row = tables[example.type].rows.find(({ id }) => id === trigger.dataset.row);
  popupTarget = { trigger, index, row, example };
  popup.innerHTML = menuItems({ pinned: example.pinned.has(row.id), disabled: false, table: true });
  trigger.setAttribute("aria-expanded", "true");
  popup.showPopover();
  positionPopup();
  popup.querySelector("button").focus({ preventScroll: true });
}

function closePopup(restoreFocus = false) {
  if (!popupTarget) return;
  const { trigger } = popupTarget;
  popupTarget = undefined;
  popup.hidePopover();
  trigger.setAttribute("aria-expanded", "false");
  if (restoreFocus) trigger.focus({ preventScroll: true });
}

function openInlineMenu(index) {
  const example = examples.menu[index];
  example.open = true;
  if (example.mode === "closed") example.mode = "opened";
  inlineActive = index;
  renderLane(index);
  el(`demo-menu-${index}`).querySelector("button").focus({ preventScroll: true });
}

function closeInlineMenu(index, restoreFocus = false) {
  const example = examples.menu[index];
  example.open = false;
  if (example.mode === "opened") example.mode = "closed";
  inlineActive = undefined;
  renderLane(index, restoreFocus ? "demo-menu" : undefined);
}

function showDialog(title, body, { confirm, onConfirm, returnFocus } = {}) {
  el("detail-title").textContent = title;
  el("detail-body").innerHTML = body;
  el("dialog-actions").innerHTML = confirm
    ? `<button class="control" value="cancel" autofocus>Отмена</button><button class="control sample-button danger" value="confirm">${confirm}</button>`
    : '<button class="control" value="close" autofocus>Готово</button>';
  dialogAction = { onConfirm, returnFocus };
  dialog.returnValue = "";
  dialog.showModal();
  dialog.querySelector("[autofocus]").focus();
}

function showDetails(row, returnFocus) {
  const object = objects[row.object];
  const fields = object
    ? [["Ресурс", row.resource], ["Доступно", units(row.amount)], ["Статус", resourceStatus[statusOf(row)]]]
    : [["Дата", row.date], ["Изменение", signedCredits(row.amount)], ["Баланс", credits(row.balance)]];
  const image = object ? `<img class="detail-image" src="assets/${object.file}" alt="Голограмма: ${object.name}">` : "";
  showDialog(row.name, `${image}<dl class="detail-list">${fields.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join("")}</dl>`, { returnFocus });
}

function showObject(key) {
  const object = objects[key];
  showDialog(object.name, `<img class="detail-image" src="assets/${object.file}" alt="Голограмма: ${object.name}"><p class="detail-text">${object.description}</p>`);
}

function setTableFeedback(example, message) {
  example.feedback = message;
  announce(message);
}

function runMenuAction(action, target) {
  const { index, example, row, trigger } = target;
  const isTable = Boolean(trigger);
  const focusKey = isTable ? trigger.dataset.focus : "demo-menu";
  const restore = () => focusInLane(index, focusKey);
  if (isTable) closePopup(true);
  else closeInlineMenu(index, true);

  if (action === "menu-detail") {
    showDetails(row, restore);
  }

  if (action === "menu-pin") {
    if (isTable) {
      const wasPinned = example.pinned.delete(row.id);
      if (!wasPinned) example.pinned.add(row.id);
      example.page = 0;
      setTableFeedback(example, wasPinned ? "Запись откреплена." : "Запись закреплена в начале списка.");
    } else {
      example.pinned = !example.pinned;
      example.feedback = example.pinned ? "Объект закреплён." : "Объект откреплён.";
      announce(example.feedback);
    }
    renderLane(index, focusKey);
    if (!document.activeElement?.closest(".preview")) focusInLane(index, "sort");
  }

  if (action === "menu-remove") {
    showDialog(isTable ? "Скрыть запись?" : "Убрать объект из списка?",
      `<p class="detail-text">${row.name} будет скрыт в этом примере.</p>`, {
        confirm: "Скрыть", returnFocus: restore,
        onConfirm: () => {
          if (isTable) {
            example.hidden.add(row.id);
            example.page = Math.max(0, Math.min(example.page, Math.ceil(visibleRows(example).length / pageSize) - 1));
            setTableFeedback(example, "Запись скрыта. Сброс вернёт исходный список.");
          } else {
            example.removed = true;
            example.feedback = "Объект скрыт.";
            announce(example.feedback);
          }
          renderLane(index, isTable ? "filter" : "menu-restore");
        }
      });
  }
}

function buttonAction(index, example, key) {
  const feedback = {
    primary: "Цикл добычи запущен.",
    secondary: "Маршрут к астероиду А-14 открыт.",
    quiet: "Открыты сведения об астероиде.",
    danger: "Цикл добычи остановлен."
  };
  const finish = () => {
    example.pending = "";
    example.feedback = feedback[key];
    if (currentComponent !== "buttons" || examples.buttons[index] !== example || (index === 1 && !comparing)) return;
    announce(example.feedback);
    const active = document.activeElement;
    const lane = previews.querySelector(`[data-lane="${index}"]`);
    if (active === document.body || lane.contains(active)) {
      renderLane(index, active.dataset.focus || `button-${key}`);
    } else renderLane(index);
  };
  if (key === "primary") {
    if (example.pending) return;
    example.pending = key;
    renderLane(index, "mode");
    setTimeout(finish, 650);
    return;
  }
  if (key === "danger") {
    showDialog("Остановить добычу?", '<p class="detail-text">Текущий демонстрационный цикл завершится.</p>', {
      confirm: "Остановить", onConfirm: finish, returnFocus: () => focusInLane(index, "button-danger")
    });
    return;
  }
  finish();
  if (key === "quiet") showDetails(menuDemoRow, () => focusInLane(index, "button-quiet"));
  if (key === "secondary") showDialog("Маршрут к астероиду А-14", '<p class="detail-text">Текущая позиция → Астероид А-14 · 12 мин.</p>',
    { returnFocus: () => focusInLane(index, "button-secondary") });
}

const clickActions = {
  type: ({ example, value }) => {
    Object.assign(example, { type: value, page: 0, filter: "all", sort: "none", feedback: "" });
  },
  sort: ({ example }) => {
    example.sort = { none: "ascending", ascending: "descending", descending: "none" }[example.sort];
    example.page = 0;
  },
  page: ({ example, value }) => {
    example.page += Number(value);
  },
  restore: ({ example }) => {
    example.hidden.clear();
    Object.assign(example, { filter: "all", page: 0, feedback: "" });
  },
  retry: ({ example }) => {
    example.mode = "filled";
    example.feedback = "Список обновлён.";
    announce(example.feedback);
  },
  popup: ({ trigger, index }) => openPopup(trigger, index),
  button: ({ index, example, value }) => buttonAction(index, example, value),
  "demo-menu": ({ index, example }) => example.open ? closeInlineMenu(index, true) : openInlineMenu(index),
  "menu-restore": ({ example }) => {
    Object.assign(example, { removed: false, feedback: "Объект снова в списке." });
    announce(example.feedback);
  },
  "object-detail": ({ example }) => showObject(example.object)
};

function handleClick(event) {
  const trigger = event.target.closest("button[data-action]");
  if (!trigger) return;
  const { action, value, focus } = trigger.dataset;
  if (action.startsWith("menu-") && action !== "menu-restore") {
    if (popup.contains(trigger) && popupTarget) runMenuAction(action, popupTarget);
    else {
      const index = Number(trigger.closest(".preview").dataset.lane);
      runMenuAction(action, { index, example: examples.menu[index], row: menuDemoRow });
    }
    return;
  }
  const index = Number(trigger.closest(".preview").dataset.lane);
  const example = examples[currentComponent][index];
  clickActions[action]({ trigger, index, example, value });
  if (["popup", "button", "demo-menu", "object-detail"].includes(action)) return;
  let nextFocus = focus;
  if (action === "retry") nextFocus = "mode";
  if (action === "restore") nextFocus = "filter";
  if (action === "menu-restore") nextFocus = "demo-menu";
  if (action === "page" && (example.page === 0 || (example.page + 1) * pageSize >= visibleRows(example).length)) {
    nextFocus = value === "1" ? "previous" : "next";
  }
  renderLane(index, nextFocus);
}

function handleMenuKeys(event) {
  const trigger = event.target.closest("button[aria-haspopup='menu']");
  const menu = event.target.closest("[role='menu']");
  if (!trigger && !menu) return;
  if (trigger && ["ArrowDown", "ArrowUp"].includes(event.key)) {
    event.preventDefault();
    const index = Number(trigger.closest(".preview").dataset.lane);
    if (trigger.dataset.action === "popup") {
      if (!popupTarget) openPopup(trigger, index);
      if (event.key === "ArrowUp") popup.querySelector("button:last-child").focus();
    } else {
      openInlineMenu(index);
      if (event.key === "ArrowUp") [...el(`demo-menu-${index}`).querySelectorAll("button:not(:disabled)")].at(-1).focus();
    }
    return;
  }
  if (!menu) return;
  if (event.key === "Escape") {
    event.preventDefault();
    if (menu === popup) closePopup(true);
    else closeInlineMenu(Number(menu.closest(".preview").dataset.lane), true);
    return;
  }
  if (event.key === "Tab") {
    if (menu === popup) closePopup(true);
    else closeInlineMenu(Number(menu.closest(".preview").dataset.lane), true);
    return;
  }
  const items = [...menu.querySelectorAll("button:not(:disabled)")];
  const index = items.indexOf(document.activeElement);
  const choices = { ArrowDown: (index + 1) % items.length, ArrowUp: (index + items.length - 1) % items.length, Home: 0, End: items.length - 1 };
  if (Object.hasOwn(choices, event.key)) {
    event.preventDefault();
    items[choices[event.key]].focus();
  }
}

previews.addEventListener("click", handleClick);
popup.addEventListener("click", handleClick);
previews.addEventListener("change", (event) => {
  const select = event.target.closest("select[data-action]");
  if (!select) return;
  const index = Number(select.closest(".preview").dataset.lane);
  const example = examples[currentComponent][index];
  const action = select.dataset.action;
  example[action] = select.value;
  if (action === "filter") Object.assign(example, { page: 0, feedback: "" });
  if (action === "mode" && currentComponent === "menu") example.open = select.value !== "closed";
  renderLane(index, select.dataset.focus);
});

document.addEventListener("keydown", handleMenuKeys);
document.addEventListener("pointerdown", (event) => {
  if (popupTarget && !popup.contains(event.target) && !popupTarget.trigger.contains(event.target)) closePopup();
  if (inlineActive !== undefined && !event.target.closest(`[data-lane="${inlineActive}"]`)) {
    closeInlineMenu(inlineActive);
  }
});
window.addEventListener("scroll", positionPopup, true);
window.addEventListener("resize", positionPopup);

dialog.addEventListener("close", () => {
  const handlers = dialogAction;
  dialogAction = undefined;
  if (dialog.returnValue === "confirm") handlers?.onConfirm?.();
  else handlers?.returnFocus?.();
});
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});

el("component-nav").addEventListener("click", (event) => {
  const button = event.target.closest("[data-component]");
  if (button && button.dataset.component !== currentComponent) setComponent(button.dataset.component);
});
el("devices").addEventListener("click", (event) => {
  const button = event.target.closest("[data-device]");
  if (button) setDevice(button.dataset.device);
});
el("object-picks").innerHTML = Object.entries(objects).map(([key, object]) =>
  `<button type="button" class="object-pick" data-object="${key}" aria-label="${object.name}" title="${object.name}" aria-pressed="${key === selectedObject}">${icon(object.glyph)}</button>`).join("");
el("object-picks").addEventListener("click", (event) => {
  const button = event.target.closest("[data-object]");
  if (button) setHero(button.dataset.object);
});
el("compare").addEventListener("click", () => {
  comparing = !comparing;
  el("compare").setAttribute("aria-pressed", String(comparing));
  renderPreviews();
});
el("reset").addEventListener("click", () => {
  examples = freshExamples();
  comparing = false;
  el("compare").setAttribute("aria-pressed", "false");
  setHero("gas");
  setDevice("desktop");
  setComponent("tables");
  announce("Предпросмотр сброшен.");
});
new ResizeObserver(updateWidth).observe(previews);
setComponent(currentComponent);
