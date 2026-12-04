(() => {
  "use strict";
  const {x,n,icon,button,empty}=Lab;
  const D=PlaygroundData;
  const resources=new Map(D.resources.map(r=>[r.id,r]));
  const money=value=>n(value)+" CR";
  const ops=[
    ["Продажа ресурсов",3180,"ED-0001 · PORT 1","Железо ×120"],
    ["Станционная покупка",-426,"ED-0005 · PORT 1","Водяной лёд ×30"],
    ["Взнос в корпорацию",-1200,"Академия Эдема","Казна"],
    ["Вознаграждение за доставку",840,"ED-0013 · PORT 1","Доставка ресурсов"],
    ["Исследование системы",-10,"ED-0013","Сканирование"],
    ["Возврат брони",560,"ED-0017 · PORT 1","Отменённая бронь"],
  ];
  const headMining=["Объект","Ресурс","Доступно","Действие"];
  const headFinance=["Дата","Операция","Изменение","Баланс"];
  function assetFor(site){
    const files={"Каменистая":"rocky","Ледяная":"icy","Садовый мир":"garden","Газовый гигант":"gas","Пояс астероидов":"asteroids","Ледяное поле":"ice-field","Вулканическая":"lava","Пустынная":"desert"};
    return "assets/objects/object-"+(files[site.kind]||"unknown")+".svg";
  }
  function deposits(size){
    const sample=Object.values(D.sites).flatMap(sites=>sites.flatMap(site=>
      (site.resources??[]).map(id=>({site,resource:resources.get(id)})).filter(item=>item.resource)));
    return Array.from({length:size},(_,i)=>{
      const {site,resource}=sample[i%sample.length],cap=resource.rarity==="Редкий"?500:5000;
      const left=i%9===6?0:cap-(i*347+381)%cap;
      return {id:i+1,site,resource,cap,left,coord:n(site.orbit),near:site.name===sample[0].site.name,sort:[site.name,resource.name,left,0]};
    });
  }
  const formatDate=new Intl.DateTimeFormat("ru-RU",{day:"2-digit",month:"2-digit",year:"2-digit",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Yekaterinburg"});
  function ledger(size){
    const rows=[];let balance=42180;
    for(let i=size-1;i>=0;i--){
      const [title,amount,place,note]=ops[i%ops.length];
      const delta=Math.round(amount*(1+(i%7)*.09));
      const date=Date.UTC(2026,10,26,10,24)-i*1369000;
      balance+=delta;
      rows.unshift({id:i+1,title,delta,balance,date,place,note,sort:[date,title,delta,balance]});
    }
    return rows;
  }
  // Original markup follows createMining and createFinance. Lab commands never change the sample data.
  Lab.renderers.table=(host,component,variant,config,report)=>{
    const mining=component.id==="TABLE-001",mode=variant.key,key=config.state;
    const original=mode==="ORIGINAL", sortable=!original, paginate=sortable&&config.count>24;
    const rows=mining?deposits(config.count):ledger(config.count);
    let query="",page=0,index=-1,desc=false,selection=null;
    const expanded=new Set();
    function highlight(row){
      const metric=mining?row.left:row.delta;
      if(mode!=="B")return "";
      const fraction=mining?row.left/row.cap:Math.min(1,Math.abs(row.delta)/4000);
      return `<span class="meter-line" aria-label="${mining?n(fraction*100)+" процентов остатка":"Относительная величина изменения"}"><i style="width:${fraction*100}%"></i></span>`;
    }
    function action(text,id,kind,disable=""){
      return `<button class="${original?"game-button":"control compact"}" type="button" data-row="${id}" data-act="${kind}" ${kind==="expand"?`aria-expanded="${expanded.has(id)}"`:kind==="select"?`aria-pressed="${selection===id}"`:""} ${disable?`disabled title="${x(disable)}"`:""}>${text}</button>`;
    }
    function columns(row){
      if(mining){
        const {site,resource}=row;
        const obj=mode==="D"?`<img class="table-asset" src="${assetFor(site)}" alt="">`:"";
        const detail=original?`<details data-original="${row.id}" ${expanded.has(row.id)?"open":""}><summary>${x(site.name)}</summary>
          <p>${x(site.kind)} · ${x(site.quality)} · ${n(site.concentration)}%</p>${action("Информация",row.id,"info")}</details>`:
          mode==="C"||mode==="D"?action(obj+`<span>${x(site.name)}</span>`,row.id,mode==="C"?"select":"expand"):
          `<b>${x(site.name)}</b>${mode==="B"?`<small class="cell-sub">${x(site.kind)}</small>`:""}`;
        const controls=mode==="A"?`<span class="ledger-neutral">${row.near?"У объекта":"Удалён"}</span>`:
          `<div class="inline-controls">${action(row.near?"Добыть":"Приблизиться",row.id,"apply",row.left?"":"Лимит добычи исчерпан")}</div>`;
        return [detail,`${mode==="D"?`<span class="resource-code">${x(resource.code)}</span> `:""}${x(resource.name)}`,
          `<span class="quota-value">${n(row.left)} / ${n(row.cap)}</span>${highlight(row)}`,controls];
      }
      const amount=`<span class="${row.delta>=0?"ledger-income":"ledger-expense"}" title="${row.delta>=0?"Доход":"Расход"}">${row.delta>0?"+":""}${money(row.delta)}</span>`;
      const title=mode==="C"||mode==="D"?action((mode==="D"?icon(row.delta>0?"cube":"swap"):"")+x(row.title),row.id,mode==="D"?"expand":"select"):x(row.title);
      return [x(formatDate.format(row.date)),title+(mode==="A"?`<small class="cell-sub">${x(row.place)}</small>`:""),amount+highlight(row),money(row.balance)];
    }
    function render(target){
      const matches=rows.filter(row=>!query||row.sort.join(" ").toLowerCase().includes(query.toLowerCase()));
      if(index>=0)matches.sort((a,b)=>{
        const ak=a.sort[index],bk=b.sort[index];
        return (typeof ak==="number"?ak-bk:ak.localeCompare(bk,"ru"))*(desc?-1:1);
      });
      const limit=paginate?24:rows.length,last=Math.max(0,Math.ceil(matches.length/Math.max(1,limit))-1);
      const slice=matches.slice(page*limit,(page+1)*limit);
      const heads=mining?headMining:headFinance;
      const header=heads.map((title,i)=>`<th scope="col" ${sortable&&index===i?`aria-sort="${desc?"descending":"ascending"}"`:""}>${
        sortable&&(!mining||i<3)?`<button class="sort-control" type="button" data-sort="${i}">${title}<span aria-hidden="true">${index===i?(desc?"↓":"↑"):"↕"}</span></button>`:title}</th>`).join("");
      const body=key==="loading"?Array.from({length:5},()=>`<tr aria-hidden="true">${heads.map(()=>'<td><i class="skeleton"></i></td>').join("")}</tr>`).join(""):
        (key==="empty"||key==="none"||!slice.length?"":slice.map(row=>`<tr data-row-id="${row.id}" ${selection===row.id?'data-selected="true"':""}>
          ${columns(row).map(value=>`<td>${value}</td>`).join("")}</tr>${
          !original&&expanded.has(row.id)?`<tr class="row-expansion"><td colspan="4">
          ${mining?`${x(row.site.kind)} · ${x(row.site.quality)} · ${n(row.site.concentration)}% · ${row.coord} а. е.`:
            `${x(row.place)} · ${x(row.note)}`} ${mining?"":action("Квитанция",row.id,"info")}</td></tr>`:""}`).join(""));
      host.innerHTML=(key==="ready"&&sortable?`<div class="table-filter"><label>${icon("search")}<input type="search" data-filter aria-label="Фильтр строк" placeholder="Фильтр строк" value="${x(query)}"></label><span>${n(matches.length)} записей</span></div>`:"")+
        `<div class="table-wrap ${original?"":"table-exp table-"+mode.toLowerCase()} ${config.compact?"table-tight":""}" tabindex="0" aria-label="${mining?"Таблица добычи":"Таблица истории финансов"}">
        <table aria-busy="${key==="loading"}"><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table></div>`+
        (key==="loading"?'<p class="table-feedback" role="status">Загрузка записей…</p>':key==="empty"?empty(mining?"Месторождений пока нет":"Операций пока нет"):
          key==="none"||!matches.length?empty("По фильтру ничего не найдено","Измените запрос или сбросьте демонстрацию.","search"):"")+
        (paginate&&key==="ready"&&matches.length?`<div class="table-pager"><span>${n(page*limit+1)}–${n(Math.min(matches.length,(page+1)*limit))} из ${n(matches.length)}</span>
        ${button("Назад",`data-page="-1" ${page===0?"disabled":""}`)}${button("Дальше",`data-page="1" ${page>=last?"disabled":""}`)}</div>`:"");
      if(target){
        const control=host.querySelector(target);
        control?.focus({preventScroll:true});
        if(control?.type==="search"&&control.setSelectionRange)control.setSelectionRange(query.length,query.length);
      }
    }
    host.addEventListener("input",event=>{
      if(!event.target.matches("[data-filter]"))return;
      query=event.target.value;page=0;render("[data-filter]");
    });
    host.addEventListener("toggle",event=>{
      const id=event.target.dataset.original;
      if(id)event.target.open?expanded.add(+id):expanded.delete(+id);
    },true);
    host.addEventListener("click",event=>{
      const b=event.target.closest("button");if(!b)return;
      if(b.dataset.sort!==undefined){
        const next=+b.dataset.sort;desc=index===next?!desc:false;index=next;page=0;render(`[data-sort="${next}"]`);return;
      }
      if(b.dataset.page){page+=+b.dataset.page;render(`[data-page="${b.dataset.page}"]:not(:disabled)`);return;}
      const id=Number(b.dataset.row),row=rows.find(item=>item.id===id);
      if(!row)return;
      if(b.dataset.act==="expand"){
        if(expanded.has(id))expanded.delete(id);else expanded.add(id);
        b.setAttribute("aria-expanded",String(expanded.has(id)));
        render(`[data-row="${id}"][data-act="expand"]`);
      }else if(b.dataset.act==="select"){
        selection=id;render(`[data-row="${id}"][data-act="select"]`);
        report("Выбрано · "+(mining?row.site.name:row.title));
      }else report(b.textContent.trim()+" · "+(mining?row.site.name:row.title));
    });
    render();
  };
})();
