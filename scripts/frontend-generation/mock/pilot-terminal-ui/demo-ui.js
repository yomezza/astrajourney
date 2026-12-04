const paths = {
  orbit:'<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10" ry="3" transform="rotate(-32 12 12)"/>',
  galaxy:'<path d="M5 8c5-5 14-4 15 1 1 6-10 10-13 6-3-4 5-7 8-5 3 2-1 5-3 4M4 16h.01M20 5h.01M4 5h.01"/>',
  ship:'<path d="M12 3 4 17l5-2 3 3 3-3 5 2-8-14Zm0 15v3"/>',
  cargo:'<path d="M4 7 12 3l8 4v10l-8 4-8-4V7Zm0 0 8 4 8-4m-8 4v10M8 5l8 4"/>',
  station:'<circle cx="12" cy="12" r="4"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6M5 5l4 4m6 6 4 4m0-14-4 4m-6 6-4 4"/>',
  pick:'<path d="m5 20 9-9M5 8a9 9 0 0 1 13 0c2 2 3 4 3 6l-6-5-3-3-7 2Z"/>',
  clock:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  route:'<circle cx="5" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 6h9a3 3 0 0 1 0 6H8a3 3 0 1 0 0 6h9"/>',
  market:'<path d="M3 9h18l-2-5H5L3 9Zm1 0v11h16V9M9 20v-6h6v6M3 9c0 3 4 3 5 0 1 3 6 3 8 0 1 3 5 3 5 0"/>',
  wallet:'<path d="M20 8V6a2 2 0 0 0-2-2L5 7m15 4V9a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2m-5-5h6v5h-6a2.5 2.5 0 0 1 0-5Z"/>',
  scan:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4M7 12h10"/><circle cx="12" cy="12" r="3"/>',
  planet:'<circle cx="12" cy="12" r="8"/><path d="M6 7c1 3 3 2 4 4s-1 4 2 5 4-2 6-2m-3-9c-1 2-2 4 1 5l4 1M9 19l1-2"/>',
  flag:'<path d="M5 21V4m0 1c5-3 8 3 14 0v9c-6 3-9-3-14 0"/>',
  portal:'<ellipse cx="12" cy="12" rx="7" ry="9"/><ellipse cx="12" cy="12" rx="4" ry="6"/><path d="M12 9v6m-2-3h4"/>',
  chat:'<path d="M4 5h16v12H9l-5 3V5Zm4 5h8m-8 3h6"/>',
  bell:'<path d="M4 17h16l-2-3V9a6 6 0 0 0-12 0v5l-2 3Zm6 2a2 2 0 0 0 4 0M12 2v1"/>',
  idea:'<path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0l-1 2H9l-1-2Z"/>',
  search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  book:'<path d="M12 6c-3-3-5-3-9-2v14c4-1 6-1 9 2 3-3 5-3 9-2V4c-4-1-6-1-9 2Zm0 0v14"/>',
  user:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2a7 5 0 0 1 14 0v2Z"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1-2 4 2 2v4l4 2 3-1 3 1 4-2v-4l2-2-2-4-3-1-1-3Z"/>',
  tool:'<path d="M21 7a5 5 0 0 1-6 5l-8 8a2 2 0 1 1-3-3l8-8a5 5 0 0 1 5-6l-2 4 2 2 4-2Z"/>',
  grid:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>', chevron:'<path d="m9 6 6 6-6 6"/>', down:'<path d="m6 9 6 6 6-6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>', expand:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  bolt:'<path d="m13 2-8 12h6l-1 8 9-12h-6l1-8Z"/>', snow:'<path d="M12 3v18M4 8l16 8M4 16l16-8M9 5l3 2 3-2m-6 14 3-2 3 2"/>',
  gem:'<path d="m3 9 4-5h10l4 5-9 11L3 9Zm0 0h18m-14-5 5 16 5-16"/>',
  check:'<path d="m5 12 4 4L19 6"/>', pin:'<path d="m15 3 6 6-3 1-3 4v3l-2 2-8-8 2-2h3l4-3 1-3ZM9 15l-6 6"/>',
  more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  alert:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4m0 4h.01"/>', eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2"/>',
  radio:'<circle cx="12" cy="12" r="2"/><path d="M7 7a7 7 0 0 0 0 10m10-10a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16"/>'
};

export const esc = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const fmt = (n) => new Intl.NumberFormat("ru-RU").format(n);
export const credits = (n) => fmt(n)+" CR";
export const signed = (n) => (n >= 0 ? "+" : "−")+credits(Math.abs(n));
export const glyph = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] ?? paths.orbit}</svg>`;
export const label = (text, tone = "") => `<span class="tag ${tone}">${esc(text)}</span>`;

export function btn(text, action, value = "", opts = {}) {
  const {icon, cls = "", disabled, title = "", active} = opts;
  return `<button type="button" class="btn ${cls}" data-action="${action}" data-value="${esc(value)}"${disabled?" disabled":""}${title?` title="${esc(title)}"`:""}${active===undefined?"":` aria-pressed="${active}"`}>${icon?glyph(icon):""}${esc(text)}</button>`;
}

export const go = (text, page, opts) => btn(text,"open",page,opts);
export const iconBtn = (text, icon, action, val = "", opts = {}) => btn(text, action, val, {...opts,icon,cls:`icon-btn ${opts.cls || ""}`}).replace(esc(text)+"</button>",`<span class="visually-hidden">${esc(text)}</span></button>`);

export function tabs(name, entries, value, accessible) {
  return `<div class="tabs" role="group" aria-label="${esc(accessible)}">${entries.map(([key,text])=>btn(text,"tab",name+"|"+key,{active:key===value})).join("")}</div>`;
}

export function options(items, selected="") {
  return items.map(([id,text])=>`<option value="${esc(id)}"${id===selected?" selected":""}>${esc(text)}</option>`).join("");
}

export const select = (name, title, opts, selected) => `<label class="field">${esc(title)}<select name="${name}">${options(opts,selected)}</select></label>`;
export const numberField = (name,title,value,min,max) => `<label class="field">${esc(title)}<input name="${name}" type="number" value="${value}" min="${min}" max="${max}" step="1" required></label>`;
export const input = (name,title,placeholder,length=60) => `<label class="field">${esc(title)}<input name="${name}" placeholder="${esc(placeholder)}" maxlength="${length}" required></label>`;
export const area = (name,title,placeholder,length=500) => `<label class="field">${esc(title)}<textarea name="${name}" placeholder="${esc(placeholder)}" maxlength="${length}" rows="4" required></textarea></label>`;
export const submit = (text) => `<button class="btn primary" type="submit">${esc(text)}</button>`;
export const form = (action, body, text) => `<form class="game-form" data-form="${action}">${body}<p class="form-error" role="alert" hidden></p>${submit(text)}</form>`;

export function panel(title, body, {icon, extra = "", cls = "", description = ""} = {}) {
  return `<section class="panel ${cls}">${title?`<header class="panel-head"><div class="panel-title">${icon?`<span class="glyph-box">${glyph(icon)}</span>`:""}<div><h2>${esc(title)}</h2>${description?`<p>${esc(description)}</p>`:""}</div></div>${extra}</header>`:""}${body}</section>`;
}
export const empty = (text, icon = "cargo") => `<p class="empty">${glyph(icon)}${esc(text)}</p>`;
export const fact = (name, value) => `<div><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`;
export const facts = (values) => `<dl class="facts">${values.map(([k,v])=>fact(k,v)).join("")}</dl>`;

export const meter = (name, value, total, tone="amber") => `<div class="meter ${tone}"><div><span>${esc(name)}</span><strong>${fmt(value)} / ${fmt(total)}</strong></div><progress value="${Math.min(value,total)}" max="${total}" aria-label="${esc(name)}"></progress></div>`;
export const thumb = (asset, title="", cls="") => `<div class="hologram ${cls}"><img src="assets/${asset}" alt="${esc(title)}" loading="lazy" decoding="async"></div>`;

export function table(title, cols, rows, blank = "Пока нет записей") {
  return rows.length ? `<div class="table-wrap"><table aria-label="${esc(title)}"><thead><tr>${cols.map(col=>`<th scope="col">${esc(col)}</th>`).join("")}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : empty(blank);
}
export const item = (name, hint="", icon="orbit", tone="") => `<span class="item"><span class="item-glyph ${tone}">${glyph(icon)}</span><span><strong>${esc(name)}</strong>${hint?`<small>${esc(hint)}</small>`:""}</span></span>`;
