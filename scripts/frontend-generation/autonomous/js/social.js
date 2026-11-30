(() => {
  "use strict";
  const S=AstraSession,W=AstraWorld,V=AstraViews;
  const {X,N,btn,open,form,field,select,submit,section,table,empty}=V;
  const home=W.portKey(W.data.ports[0],"station");
  const names={finance:"Казна",warehouse:"Склад",manage:"Приём участников",projects:"Проекты"};
  const status={pending:"На рассмотрении",under_review:"На проверке",approved:"Одобрено",rejected:"Отклонено",implemented:"Реализовано"};
  const texts=[
    {id:"route",title:"Как построить маршрут",group:"Навигация",text:"Выберите системы по порядку. Перед запуском проверьте расход топлива и время. Отмена оставшихся точек не прерывает текущий участок."},
    {id:"mining",title:"Добыча и квоты",group:"Ресурсы",text:"Подойдите к известному месторождению и выберите ресурс, совместимый с добытчиком. До следующего тика партия занимает резерв трюма. При отмене квота возвращается."},
    {id:"market",title:"Торговля на станции",group:"Экономика",text:"Для прямой сделки пристыкуйтесь к станции. Резерв можно оформить удалённо. Прилетите за ним к станции продажи или отмените бронь, чтобы вернуть средства."},
    {id:"ice",title:"Водяной лёд",group:"Ресурсы",text:"Лёд хранится в трюме или на складе. Рыночные запасы и цены зависят от станции. Смотрите профиль месторождения перед добычей."},
    {id:"planet",title:"Посадочная площадка",group:"Колонии",text:"Выберите площадку с орбиты. Пока визит продолжается, корабль закреплён за вами. Возвращайтесь через площадку или доступное восстановление."},
  ];
  function fixture(){
    const sector=W.data.surface.geo.sectors.find(s=>s.land>.6).number;
    return {companies:[
      {id:"academy",name:"Академия Эдема",tag:"EDU",policy:"open",owner:null,roles:{},members:[],credits:0,storage:{},requests:[],projects:[]},
      {id:"founders",name:"Предел",tag:"LIM",policy:"application",owner:"54",roles:{},members:["53","54"],credits:25000,
        storage:{[home]:{iron:90,silicon:30}},requests:[],projects:[{id:"landing",name:"Южная площадка",sector:W.neighborSector,need:60,items:[],stage:"Строится",revision:1}]},
    ],ideas:[],categories:[{id:"gameplay",name:"Игровые механики",active:true},{id:"ui",name:"Интерфейс",active:true}],
    chats:{global:[{id:"welcome",author:"Маяк Эдема",sender:"other",body:"Порт 1 открыт для стыковки."}]},groups:[],favorites:{},mutes:{},journal:[],
    preferences:{},modRoles:{},articles:structuredClone(texts),sector};
  }
  const data=()=>S.shared().social??=fixture();
  const member=app=>data().companies.find(c=>c.members.includes(app.account.id));
  const owns=(app,c)=>c?.owner===app.account.id;
  const can=(app,c,right)=>!!c&&(owns(app,c)||c.roles[app.account.id]?.includes(right));
  const isAdmin=app=>app.account.role==="admin";
  const moderator=app=>isAdmin(app)||(data().modRoles[app.account.id]??app.account.role==="moderator");
  const id=()=>S.uuid();
  const findPilot=key=>S.fixtures.find(a=>a.id===key);
  const amount=(value,max=1000000000)=>{const n=Number(value);if(!Number.isSafeInteger(n)||n<1||n>max)throw Error("Укажите допустимое целое количество");return n;};
  const text=(value,min,max)=>{const s=String(value??"").normalize("NFC").trim();if([...s].length<min||[...s].length>max)throw Error(`Допустимая длина от ${min} до ${max} знаков`);return s;};
  const label=(name,key,value="",kind="text")=>field(name,`<input name="${key}" type="${kind}" value="${X(value)}" required>`);
  const count=(name="qty",title="Количество")=>label(title,name,1,"number");
  const options=(list)=>list.map(a=>[a.id,a.name]);
  function prepare(app){
    const c=member(app),d=app.demo.state;
    d.company=c?.name??"—";
    d.companyStorage=!!c;
    d.companyWithdraw=can(app,c,"warehouse");
    d.corporate=c?.storage??{};
    d.companyBudget=c?.credits??0;
    const base=d.projects.find(p=>!p.id)||{name:"Посадочный сектор",sector:data().sector,stage:"Общедоступная площадка"};
    d.projects=[base,...(c?.projects??[]).filter(p=>p.stage==="Действующая площадка")];
  }
  function corps(app){
    const own=member(app),store=data(),filter=(app.ui.companyQuery??"").toLowerCase();
    const directory=store.companies.filter(c=>!c.closed&&(c.name+" "+c.tag).toLowerCase().includes(filter));
    return form("company-search",label("Поиск компании","query",app.ui.companyQuery??"")+submit("Найти"))+
      section("Каталог",table(["Корпорация","Участники","Действие"],directory.map(c=>{
        const request=c.requests.find(r=>r.pilot===app.account.id&&r.status==="pending");
        return [X(c.name+" · "+c.tag),N(c.members.length),
          c===own?V.badge("Вы участник"):request?btn(request.type==="invite"?"Принять приглашение":"Отозвать заявку",request.type==="invite"?"company-accept":"company-requests",`data-id="${c.id}" data-request="${request.id}" data-intent="cancel"`):
            btn(c.policy==="open"?"Вступить":"Подать заявку",c.policy==="open"?"company-join":"company-apply",`data-id="${c.id}"`,own?"Сначала покиньте свою корпорацию":"")];
      })))+
      (!own?section("Создание корпорации",form("company-create",label("Название","name")+label("Тег","tag")+submit("Создать · 1 000 000 кр."))):
        section(own.name,`<p>Казна · ${N(own.credits)} кр. · ${owns(app,own)?"Владелец":"Участник"}${own.flag?" · "+X(own.flag):""}</p>`+
          form("company-funds",count("qty","Кредиты")+
            '<button type="submit" name="intent" value="deposit">Внести</button>'+
            (can(app,own,"finance")?'<button type="submit" name="intent" value="withdraw">Снять</button>':""))+
          (owns(app,own)?form("company-flag",label("Знак","flag",own.flag??"")+submit("Сохранить флаг")):"")+
          table(["Пилот","Права"],own.members.map(p=>[X(findPilot(p)?.name??"Пилот"),
            p===own.owner?"Владелец":X((own.roles[p]??[]).map(key=>names[key]).join(", ")||"Участник")]))+
          (owns(app,own)?form("company-rights",field("Пилот",select("pilot",options(own.members.filter(p=>p!==own.owner).map(key=>({id:key,name:findPilot(key)?.name??"Пилот"})))))+
            Object.entries(names).map(([key,name])=>field(name,`<input type="checkbox" name="${key}">`)).join("")+submit("Заменить права")):"")+
          (can(app,own,"manage")?form("company-invite",field("Пилот",select("pilot",options(S.fixtures.filter(a=>!store.companies.some(c=>c.members.includes(a.id))))))+submit("Пригласить")):"")+
          (can(app,own,"manage")?table(["Заявки",""],own.requests.filter(r=>r.type==="apply"&&r.status==="pending").map(r=>[
            X(findPilot(r.pilot)?.name??"Пилот"),btn("Принять","company-requests",`data-id="${own.id}" data-request="${r.id}" data-intent="accept"`)+
            btn("Отклонить","company-requests",`data-id="${own.id}" data-request="${r.id}" data-intent="reject"`)])):"")+
          `<div class="inline">${btn("Покинуть","company-leave","",owns(app,own)?"Сначала передайте владение":"")}${open("cargo",app.shipId,"Склады")}${open("colonies","","Проекты колонии")}</div>`+
          (owns(app,own)?form("company-transfer",field("Новый владелец",select("pilot",options(own.members.filter(p=>p!==own.owner).map(key=>({id:key,name:findPilot(key)?.name??"Пилот"})))))+submit("Передать владение"))+
            btn("Распустить","company-dissolve"):"")));
  }
  function colonies(app){
    const c=member(app),d=app.demo,ship=app.ship;
    const projectList=c?.projects??[];
    const surface=W.data.surface,target=W.portKey(surface.star,surface.site);
    return open("site",target,"Планета и площадка")+
      (c&&can(app,c,"projects")?form("colony-create",label("Название проекта","name")+field("Сектор",select("sector",[[data().sector,"Посадочный "+data().sector],[W.neighborSector,"Соседний "+W.neighborSector]]))+submit("Создать проект")):"")+
      section("Проекты корпорации",projectList.length?projectList.map(p=>{
        const total=p.items.reduce((n,row)=>n+row.qty,0),mine=p.items.filter(row=>row.pilot===app.account.id).reduce((n,row)=>n+row.qty,0);
        const attrs=`data-id="${p.id}" data-revision="${p.revision}"`;
        const compatible=ship.star===surface.star&&ship.object===surface.site&&ship.position_mode==="orbit";
        return `<div class="operation"><h3>${X(p.name)} · сектор ${p.sector}</h3><p>${X(p.stage)} · железо ${N(total)} / ${N(p.need)} ед.</p>`+
          (p.stage==="Строится"?form("colony-contribute",count()+submit("Внести железо из трюма",!compatible?"Выйдите на орбиту планеты":""),
            attrs)+(!compatible?'<p class="restriction">Для вклада выйдите на орбиту планеты.</p>':"")+
            (mine?btn("Отозвать вклад · "+mine+" ед.","colony-withdraw",attrs,compatible?"":"Выйдите на орбиту планеты"):""):"")+
          (p.stage==="Отменён"&&mine?btn("Получить возврат","colony-refund",attrs,compatible?"":"Выйдите на орбиту планеты"):"")+
          (can(app,c,"projects")&&p.stage==="Строится"?btn("Отменить проект","colony-cancel",attrs):"")+
          (can(app,c,"projects")?form("colony-name",label("Название","name",p.name)+submit("Переименовать"),attrs):"")+"</div>";
      }).join(""):empty("Доступных корпоративных проектов нет"));
  }
  function channels(app){
    const out=[["global","Глобальный"],["favorites","Избранное"]];
    const c=member(app),v=app.demo.state.ships.find(s=>s.position_mode==="parked")?.visited;
    if(c)out.push(["company/"+c.id,"Корпоративный"]);
    if(v)out.push(["planet/"+W.data.surface.star,"Планетарный"],["sector/"+v.sector,"Сектор "+v.sector]);
    for(const g of data().groups){if(g.members.includes(app.account.id))out.push(["private/"+g.id,g.name]);}
    return out;
  }
  const chatChannel=app=>app.ui.channel||"global";
  function unread(app,key){
    const seen=app.ui.readAt?.[key]??0;
    return (data().chats[key]??[]).filter((row,index)=>index>=seen&&row.sender!==app.account.id).length;
  }
  function markRead(app,key){(app.ui.readAt??={})[key]=(data().chats[key]??[]).length;}
  const fav=app=>data().favorites[app.account.id]??={folders:[],items:[]};
  const visibleChat=(app,key)=>channels(app).some(([id])=>id===key);
  function comms(app){
    const optionsList=channels(app),key=chatChannel(app),query=(app.ui.chatSearch??"").toLowerCase();
    const canRead=visibleChat(app,key),g=data().groups.find(g=>"private/"+g.id===key);
    const available=canRead&&!app.ui.disconnected;
    let rows=available?(data().chats[key]??[]).filter(r=>(r.author+" "+r.body).toLowerCase().includes(query)):[];
    const invites=data().groups.filter(g=>g.invites.includes(app.account.id)&&!g.members.includes(app.account.id));
    const favorites=fav(app);
    const owner=app.account.id;
    const pending=app.ui.chatOutbox;
    return form("chat-channel",field("Каналы",select("channel",optionsList.map(([id,label])=>[id,label+(unread(app,id)?" · новых "+unread(app,id):"")]),key))+submit("Открыть"))+
      (app.ui.disconnected?`<p class="restriction">Связь прервана. ${btn("Восстановить","chat-connect")}</p>`:
        !canRead?'<p class="restriction">Доступ к каналу изменился. Выберите доступный канал.</p>':btn("Прервать связь","chat-disconnect"))+
      (invites.length?section("Приглашения",invites.map(g=>btn("Принять · "+g.name,"chat-invite-accept",`data-id="${g.id}"`)).join("")):"")+
      (canRead&&key==="favorites"?section("Папки и сообщения",
        form("chat-folder",label("Папка","name")+submit("Создать папку"))+
        table(["Запись","Папка",""],favorites.items.map(row=>[X(row.body),
          form("chat-favorite-move",field("Папка",select("folder",[["","Без папки"],...options(favorites.folders)],row.folder))+submit("Переместить"),`data-id="${row.id}"`),
          btn("Удалить","chat-favorite-delete",`data-id="${row.id}"`)]))):
      available?section("Разговор",`<p>${X(g?g.members.map(p=>findPilot(p)?.name??"Пилот").join(", "):optionsList.find(([id])=>id===key)?.[1])}</p>`+
        form("chat-search",label("Поиск сообщений","query",app.ui.chatSearch??"")+submit("Найти"))+
        (rows.length?`<ol class="chat-rows">${rows.slice(-100).map(row=>`<li><strong>${X(row.author)}</strong><p>${X(row.body)}</p><div class="inline">
          ${btn("В избранное","chat-save",`data-id="${row.id}"`)}${row.sender===owner||moderator(app)?btn("Удалить","chat-delete",`data-id="${row.id}"`):""}</div></li>`).join("")}</ol>`:empty("Сообщений нет"))+
        btn("Отметить прочитанным","chat-read")+(pending?btn("Повторить отправку","chat-retry"):"")+
        form("chat-send",field("Сообщение",`<textarea name="text" required maxlength="2500">${X(pending?.body??"")}</textarea>`)+submit("Отправить"))+
        btn("Событие: упоминание","chat-mention")):"")+
      section("Личные разговоры и группы",form("chat-group",label("Название","name")+field("Пригласить",select("pilot",options(S.fixtures.filter(a=>a.id!==owner))))+submit("Начать разговор"))+
        (g?btn("Покинуть разговор","chat-group-action",`data-id="${g.id}" data-intent="leave"`):"")+
        (g?.owner===owner?form("chat-group-invite",field("Пилот",select("pilot",options(S.fixtures.filter(a=>!g.members.includes(a.id)&&!g.invites.includes(a.id)))))+submit("Пригласить"),`data-id="${g.id}"`)+
          form("chat-group-name",label("Название","name",g.name)+submit("Переименовать"),`data-id="${g.id}"`)+
          form("chat-group-owner",field("Участник",select("pilot",options(S.fixtures.filter(a=>g.members.includes(a.id)&&a.id!==owner))))+submit("Передать владение"),`data-id="${g.id}"`)+
          btn("Удалить разговор","chat-group-action",`data-id="${g.id}" data-intent="delete"`):""))+
      (moderator(app)?section("Модерация",form("chat-mute",field("Пилот",select("pilot",options(S.fixtures.filter(a=>a.id!==owner))))+
        label("Причина","reason")+ '<button value="mute" name="intent">Ограничить отправку на 10 мин</button><button value="unmute" name="intent">Снять ограничение</button>')):"");
  }
  function guide(app){
    const term=(app.ui.guideQuery||"").toLowerCase(),category=app.ui.guideCategory||"",selected=app.ui.article;
    const list=data().articles.filter(a=>!a.hidden);
    const article=list.find(a=>a.id===selected);
    const groups=["",...new Set(list.map(a=>a.group))];
    const matches=list.filter(a=>(!category||category===a.group)&&(a.title+" "+a.text).toLowerCase().includes(term));
    return form("guide-search",label("Поиск","query",app.ui.guideQuery??"")+field("Категория",select("category",groups.map(a=>[a,a||"Все категории"]),category))+submit("Найти"))+
      (selected?section(article?.title??"Статья недоступна",article?`<p>${X(article.text)}</p>`:""):"")+
      section("Статьи",matches.length?`<div class="inline">${matches.map(a=>btn(a.title,"guide-article",`data-id="${a.id}"`)).join("")}</div>`:empty("По запросу ничего не найдено"));
  }
  function ideas(app){
    const store=data(),rows=store.ideas.filter(row=>row.authorId===app.account.id||isAdmin(app)||row.status!=="pending");
    return form("idea-submit",label("Название","title")+field("Категория",select("category",options(store.categories.filter(c=>c.active))))+
      field("Описание",'<textarea name="description" required maxlength="3000"></textarea>')+submit("Отправить"))+
      section("Предложения",rows.length?table(["Название","Категория","Статус"],rows.map(row=>[X(row.title),X(store.categories.find(c=>c.id===row.category)?.name),X(status[row.status])])):empty("Предложений пока нет"));
  }
  function admin(app){
    if(!isAdmin(app))return empty("Нужна роль администратора");
    const store=data();
    return section("Игроки",table(["Пилот","Модерация",""],S.fixtures.map(a=>[
      X(a.name),store.modRoles[a.id]??a.role==="moderator"?"Доступна":"—",
      btn("Переключить право модерации","admin-moderator",`data-id="${a.id}"`)])))+
      section("Мир и время",`<div class="inline">${btn("Продвинуть 10 секунд","advance",'data-time="10"')}${open("testing","","Стартовые ситуации")}</div>
        <p>${N(W.stars.size)} систем · ${N(W.data.lanes.length)} гиперлиний · ${N(W.data.surface.geo.sectors.length)} секторов посадочной планеты</p>`+
        form("admin-settings",label("Интервал тика, с","tick",app.demo.state.settings.tickSeconds,"number")+
          label("Шаг ЭД","date",app.demo.state.settings.dateStep,"number")+label("Сканирование, с","scan",app.demo.state.settings.scanSeconds,"number")+
          submit("Предпросмотр"),`data-revision="${app.demo.state.settings.revision}"`)+btn("Синтетическая проверка","admin-synthetic")+
        (app.ui.synthetic?`<p>Проверка мира · ${X(app.ui.synthetic)}</p>`:""))+
      section("Ресурсы",form("admin-stock",field("Ресурс",select("resource",options([...W.resources.values()])))+count()+submit("Пополнить трюм")))+
      section("Руководство",form("admin-article",label("Название","title")+label("Категория","group")+field("Текст",'<textarea name="text" required></textarea>')+submit("Опубликовать"))+
        store.articles.map(a=>btn(a.hidden?"Показать · "+a.title:"Скрыть · "+a.title,"admin-article",`data-id="${a.id}"`)).join(""))+
      section("Идеи",form("admin-category",label("Категория","name")+submit("Добавить"))+
        store.categories.map(c=>btn((c.active?"Закрыть · ":"Открыть · ")+c.name,"admin-category",`data-id="${c.id}"`)).join("")+
        table(["Идея","Статус"],store.ideas.map(i=>[X(i.title),
          form("admin-idea",field("Статус",select("status",Object.entries(status),i.status))+submit("Сохранить"),`data-id="${i.id}"`)])))+
      section("Журнал управления",store.journal.length?table(["Пилот","Операция","Время, с"],store.journal.map(row=>[X(row.actor),X(row.action),N(row.at)])):empty("Изменений пока нет"));
  }
  function descriptor(app,type){
    const section={company:["Корпорации",corps],colonies:["Колонии и площадки",colonies],comms:["Связь",comms],
      guide:["Руководство",guide],ideas:["Идеи игроков",ideas],admin:["Управление",admin]}[type];
    if(section)return [section[0],app.account.name,section[1](app)];
  }
  function send(app,command){
    const d=app.demo,store=data();
    d.require(visibleChat(app,command.key)&&command.key!=="favorites","Доступ к этому каналу изменился");
    d.require(!app.ui.disconnected,"Связь прервана. Повторите после восстановления.");
    d.require((store.mutes[app.account.id]?.until??0)<=Date.now(),"Отправка сообщений временно ограничена");
    const rows=store.chats[command.key]??=[];
    if(!rows.some(row=>row.id===command.id))rows.push({id:command.id,author:app.account.name,sender:app.account.id,body:command.body});
    app.ui.chatOutbox=null;
  }
  function company(app,key){
    const c=data().companies.find(row=>row.id===key&&!row.closed);
    app.demo.require(c,"Корпорация недоступна");
    return c;
  }
  function project(app,key,revision){
    const c=member(app),row=c?.projects.find(p=>p.id===key);
    app.demo.require(row,"Проект недоступен");
    app.demo.require(row.revision===Number(revision),"Проект изменился. Откройте его заново.");
    return row;
  }
  function activeLandingShip(app){
    const ship=app.ship,surface=W.data.surface;
    app.demo.require(ship.star===surface.star&&ship.object===surface.site&&ship.position_mode==="orbit"&&!ship.job,
      "Выйдите на орбиту планеты вне операции");
    return ship;
  }
  function refund(app,ship,quantity){
    app.demo.require(app.demo.free(ship)>=quantity,"Для возврата освободите трюм");
    ship.cargo.iron=(ship.cargo.iron??0)+quantity;
  }
  function click(app,u,helpers){
    const d=app.demo,s=d.state,store=data(),me=app.account.id,own=member(app);
    const action=u.action,key=u.id;
    const require=d.require;
    const log=change=>store.journal.unshift({actor:app.account.name,action:change,at:s.seconds});
    if(action.startsWith("admin-"))require(isAdmin(app),"Нужна роль администратора");
    switch(action){
      case "company-join":require(!own,"Сначала покиньте корпорацию");{
        const c=company(app,key);require(c.policy==="open","Подайте заявку");c.members.push(me);break;
      }
      case "company-apply":{
        const c=company(app,key);require(!own,"Сначала покиньте корпорацию");
        require(!c.requests.some(r=>r.pilot===me&&r.status==="pending"),"Заявка уже существует");
        c.requests.push({id:id(),pilot:me,type:"apply",status:"pending"});break;
      }
      case "company-accept":
      case "company-requests":{
        const c=company(app,key),r=c.requests.find(r=>r.id===u.request);
        require(r?.status==="pending","Приглашение или заявка уже обработаны");
        if(action==="company-accept"){
          require(!own&&r.pilot===me&&r.type==="invite","Приглашение недоступно");c.members.push(me);r.status="accepted";
        }else if(u.intent==="cancel"){
          require(r.pilot===me&&r.type==="apply","Можно отозвать только свою заявку");r.status="cancelled";
        }else{
          require(can(app,c,"manage")&&r.type==="apply","Нужно право приёма участников");
          if(u.intent==="accept"){require(!store.companies.some(c=>c.members.includes(r.pilot)),"Пилот уже в корпорации");c.members.push(r.pilot);}
          r.status=u.intent==="accept"?"accepted":"rejected";
        }
        break;
      }
      case "company-leave":
        require(own&&!owns(app,own),"Сначала передайте владение");
        own.members=own.members.filter(p=>p!==me);delete own.roles[me];break;
      case "company-dissolve":
        require(owns(app,own),"Требуется владелец");
        helpers.approve("Распустить корпорацию",`«${own.name}» потеряет участников и корпоративный канал.`,()=>{
          require(owns(app,member(app)),"Право владельца изменилось");own.closed=true;own.members=[];log("Роспуск "+own.name);
        });break;
      case "colony-withdraw":{
        const p=project(app,key,u.revision),ship=activeLandingShip(app);
        require(p.stage==="Строится","Вклады закрыты");
        const qty=p.items.filter(r=>r.pilot===me).reduce((n,row)=>n+row.qty,0);
        require(qty>0,"Нет собственного вклада");refund(app,ship,qty);
        p.items=p.items.filter(row=>row.pilot!==me);p.revision++;break;
      }
      case "colony-cancel":{
        const p=project(app,key,u.revision);
        require(can(app,own,"projects")&&p.stage==="Строится","Нет права отменить этот проект");
        helpers.approve("Отменить проект",`«${p.name}» прекратится. Вклады будут доступны к возврату с орбиты.`,()=>{
          project(app,key,u.revision);p.stage="Отменён";p.revision++;
        });break;
      }
      case "colony-refund":{
        const p=project(app,key,u.revision),ship=activeLandingShip(app);
        const qty=p.items.filter(r=>r.pilot===me).reduce((n,row)=>n+row.qty,0);
        require(p.stage==="Отменён"&&qty,"Нет возврата");
        refund(app,ship,qty);p.items=p.items.filter(row=>row.pilot!==me);p.revision++;break;
      }
      case "chat-read":{
        const channel=chatChannel(app);require(visibleChat(app,channel),"Канал недоступен");markRead(app,channel);break;
      }
      case "chat-group-action":{
        const g=store.groups.find(row=>row.id===key);
        require(g?.members.includes(me),"Разговор недоступен");
        if(u.intent==="leave"){
          require(g.owner!==me||g.members.length===1,"Сначала передайте владение");
          if(g.members.length===1){store.groups=store.groups.filter(row=>row!==g);delete store.chats["private/"+key];}
          else g.members=g.members.filter(p=>p!==me);
        }else{
          require(g.owner===me,"Требуется владелец разговора");
          helpers.approve("Удалить разговор",`«${g.name}» и история разговора будут удалены.`,()=>{
            store.groups=store.groups.filter(row=>row!==g);delete store.chats["private/"+key];app.ui.channel="global";
          });
        }
        break;
      }
      case "chat-disconnect":app.ui.disconnected=true;break;
      case "chat-connect":app.ui.disconnected=false;break;
      case "chat-retry":{
        require(app.ui.chatOutbox,"Нет ожидающих сообщений");send(app,app.ui.chatOutbox);break;
      }
      case "chat-mention":{
        const channel=chatChannel(app);require(visibleChat(app,channel)&&channel!=="favorites","Канал недоступен");
        const rows=store.chats[channel]??=[];
        rows.push({id:id(),author:"Маяк Эдема",sender:"other",body:`@${app.account.name} проверьте текущий рейс.`});
        d.note("Вас упомянули в чате",["comms",channel]);
        break;
      }
      case "chat-invite-accept":{
        const g=store.groups.find(row=>row.id===key);
        require(g?.invites.includes(me)&&!g.members.includes(me),"Приглашение недоступно");
        g.members.push(me);g.invites=g.invites.filter(p=>p!==me);app.ui.channel="private/"+key;break;
      }
      case "chat-save":
      case "chat-delete":{
        const channel=chatChannel(app);
        require(visibleChat(app,channel),"Доступ к каналу изменился");
        const rows=store.chats[channel]??[],row=rows.find(r=>r.id===key);
        require(row,"Сообщение удалено");
        if(action==="chat-save"){if(!fav(app).items.some(r=>r.id===key))fav(app).items.push({id:key,body:row.body,folder:""});}
        else{require(row.sender===me||moderator(app),"Недостаточно прав");store.chats[channel]=rows.filter(r=>r.id!==key);}
        break;
      }
      case "chat-favorite-delete":fav(app).items=fav(app).items.filter(r=>r.id!==key);break;
      case "guide-article":app.ui.article=key;break;
      case "admin-synthetic":{
        const paths=Object.entries(W.data.serverPaths);
        const passed=paths.filter(([target,path])=>JSON.stringify(W.path(W.data.ports[0],Number(target)))===JSON.stringify(path)).length;
        app.ui.synthetic=`${passed} / ${paths.length} эталонных маршрутов; ${s.ships.length} кораблей в локальном сохранении`;
        break;
      }
      case "admin-moderator":{
        const a=findPilot(key);require(a,"Пилот не найден");
        store.modRoles[key]=!(store.modRoles[key]??a.role==="moderator");log("Модерация · "+a.name);break;
      }
      case "admin-article":{
        const a=store.articles.find(row=>row.id===key);require(a,"Статья недоступна");a.hidden=!a.hidden;log("Видимость · "+a.title);break;
      }
      case "admin-category":{
        const c=store.categories.find(row=>row.id===key);require(c,"Категория недоступна");c.active=!c.active;log("Категория · "+c.name);break;
      }
    }
  }

  function submitAction(app,u,values,helpers,submitter){
    const store=data(),d=app.demo,own=member(app),me=app.account.id;
    const get=name=>String(values.get(name)??"");
    const key=u.id;
    const require=d.require;
    const log=action=>store.journal.unshift({actor:app.account.name,action,at:d.state.seconds});
    if(u.run.startsWith("admin-"))require(isAdmin(app),"Нужна роль администратора");
    switch(u.run){
      case "company-search":app.ui.companyQuery=get("query");break;
      case "company-create":{
        const name=text(get("name"),3,40),tag=text(get("tag"),2,6).toUpperCase();
        require(!own&&d.state.credits>=1000000,"Для основания нужны 1 000 000 кр. и отсутствие членства");
        require(/^[A-Z0-9]+$/.test(tag)&&!store.companies.some(c=>c.tag===tag||c.name===name),"Название или тег заняты");
        d.finance(-1000000,"Создание корпорации");
        store.companies.push({id:id(),name,tag,policy:"application",owner:me,roles:{},members:[me],credits:0,storage:{},requests:[],projects:[]});break;
      }
      case "company-funds":{
        const qty=amount(get("qty")),withdraw=submitter?.value==="withdraw";
        require(own&&(!withdraw||can(app,own,"finance")),"Нет права распоряжаться казной");
        require((withdraw?own.credits:d.state.credits)>=qty,"Недостаточно кредитов");
        own.credits+=withdraw?-qty:qty;
        d.finance(withdraw?qty:-qty,withdraw?"Снятие из казны":"Взнос в казну");break;
      }
      case "company-flag":require(owns(app,own),"Требуется владелец");own.flag=text(get("flag"),1,12);break;
      case "company-rights":{
        const pilot=get("pilot");
        require(owns(app,own)&&own.members.includes(pilot)&&pilot!==me,"Недоступная роль или участник");
        own.roles[pilot]=Object.keys(names).filter(key=>values.has(key));break;
      }
      case "company-invite":{
        const pilot=get("pilot");
        require(can(app,own,"manage")&&findPilot(pilot),"Нужно право приёма участников");
        require(!store.companies.some(c=>c.members.includes(pilot))&&!own.requests.some(r=>r.pilot===pilot&&r.status==="pending"),"Пилот уже состоит в корпорации или заявка открыта");
        own.requests.push({id:id(),pilot,type:"invite",status:"pending"});break;
      }
      case "company-transfer":{
        const pilot=get("pilot");
        require(owns(app,own)&&own.members.includes(pilot)&&pilot!==me,"Участник недоступен");
        helpers.approve("Передать владение",`${findPilot(pilot)?.name??"Пилот"} получит полномочия владельца «${own.name}».`,()=>{
          require(owns(app,own)&&own.members.includes(pilot),"Состав корпорации изменился");own.owner=pilot;
        });break;
      }
      case "colony-create":{
        const name=text(get("name"),1,40),sector=Number(get("sector"));
        require(can(app,own,"projects"),"Нужно право на создание проекта");
        require([data().sector,W.neighborSector].includes(sector)&&!store.companies.some(c=>c.projects.some(p=>p.sector===sector&&p.stage!=="Отменён")),"Сектор занят или недоступен");
        own.projects.push({id:id(),name,sector,need:60,items:[],stage:"Строится",revision:1});break;
      }
      case "colony-name":{
        const p=project(app,key,u.revision);require(can(app,own,"projects"),"Нужно право управления проектом");p.name=text(get("name"),1,40);p.revision++;break;
      }
      case "colony-contribute":{
        const p=project(app,key,u.revision),ship=activeLandingShip(app),qty=amount(get("qty"));
        require(p.stage==="Строится","Вклады закрыты");
        require((ship.cargo.iron??0)>=qty,"В трюме недостаточно железа");
        const total=p.items.reduce((n,row)=>n+row.qty,0);
        require(total+qty<=p.need,"Вклад превышает потребность площадки");
        ship.cargo.iron-=qty;p.items.push({pilot:me,qty});p.revision++;
        if(total+qty===p.need){p.stage="Действующая площадка";d.note("Строительство площадки завершено",["colonies",""]);}
        break;
      }
      case "chat-channel":require(visibleChat(app,get("channel")),"Канал недоступен");app.ui.channel=get("channel");markRead(app,app.ui.channel);break;
      case "chat-search":app.ui.chatSearch=get("query");break;
      case "chat-group":{
        const pilot=get("pilot");require(findPilot(pilot)&&pilot!==me,"Пилот недоступен");
        store.groups.push({id:id(),name:text(get("name"),1,60),owner:me,members:[me],invites:[pilot]});break;
      }
      case "chat-group-name":{
        const g=store.groups.find(row=>row.id===key);require(g?.owner===me,"Требуется владелец разговора");
        g.name=text(get("name"),1,60);break;
      }
      case "chat-group-owner":{
        const g=store.groups.find(row=>row.id===key),pilot=get("pilot");
        require(g?.owner===me&&g.members.includes(pilot)&&pilot!==me,"Участник недоступен");
        g.owner=pilot;break;
      }
      case "chat-group-invite":{
        const g=store.groups.find(row=>row.id===key),pilot=get("pilot");
        require(g?.owner===me&&findPilot(pilot)&&!g.members.includes(pilot)&&!g.invites.includes(pilot),"Приглашение недоступно");
        g.invites.push(pilot);break;
      }
      case "chat-send":{
        const body=text(get("text"),1,2500),channel=chatChannel(app);
        require(visibleChat(app,channel),"Доступ к каналу изменился");
        const pending=app.ui.chatOutbox;
        const command=pending?.body===body&&pending.key===channel?pending:{id:id(),key:channel,body};
        app.ui.chatOutbox=command;
        if(app.ui.delayNextChat){app.ui.delayNextChat=false;send(app,command);app.ui.chatOutbox=command;app.ui.disconnected=true;}
        else send(app,command);
        break;
      }
      case "chat-folder":{
        const name=text(get("name"),1,100),f=fav(app);
        require(!f.folders.some(x=>x.name===name),"Такая папка уже есть");f.folders.push({id:id(),name});break;
      }
      case "chat-favorite-move":{
        const f=fav(app),row=f.items.find(r=>r.id===key),folder=get("folder");
        require(row&&(!folder||f.folders.some(item=>item.id===folder)),"Запись или папка недоступна");row.folder=folder;break;
      }
      case "chat-mute":{
        require(moderator(app),"Нет полномочий модератора");const pilot=get("pilot");
        require(findPilot(pilot)&&pilot!==me,"Пилот недоступен");
        if(submitter?.value==="unmute")delete store.mutes[pilot];
        else store.mutes[pilot]={reason:text(get("reason"),1,200),until:Date.now()+600000};
        log("Модерация чата · "+findPilot(pilot).name);break;
      }
      case "guide-search":app.ui.guideQuery=get("query");app.ui.guideCategory=get("category");app.ui.article=null;break;
      case "idea-submit":{
        const title=text(get("title"),3,80),description=text(get("description"),10,3000),category=get("category");
        require(store.categories.some(c=>c.id===category&&c.active),"Выберите действующую категорию");
        require(store.ideas.filter(i=>i.authorId===me&&Date.now()-i.at<3600000).length<10,"Лимит · 10 идей за час");
        require(!store.ideas.some(i=>i.authorId===me&&i.description===description&&i.title===title),"Такая идея уже отправлена");
        store.ideas.unshift({id:id(),authorId:me,at:Date.now(),category,title,description,status:"pending"});break;
      }
      case "admin-settings":{
        const settings=d.state.settings,revision=Number(u.revision);
        require(settings.revision===revision,"Настройки изменились. Откройте форму заново.");
        const tickSeconds=amount(get("tick"),3600),dateStep=amount(get("date"),10000),scanSeconds=amount(get("scan"),3600);
        helpers.approve("Сохранить игровое время",`Интервал тика — ${tickSeconds} с, шаг ЭД — ${dateStep}, поиск объекта — ${scanSeconds} с.`,()=>{
          require(settings.revision===revision,"Настройки изменились. Откройте форму заново.");
          Object.assign(settings,{tickSeconds,dateStep,scanSeconds,revision:revision+1});log("Параметры игрового времени");
        });
        break;
      }
      case "admin-stock":{
        const resource=get("resource"),qty=amount(get("qty")),ship=app.ship;
        require(W.resources.has(resource)&&d.free(ship)>=qty,"Ресурс недоступен или трюм заполнен");
        helpers.approve("Пополнить трюм",`${ship.name} · ${V.resource(resource)} ×${qty}`,()=>{
          require(d.ship(ship.id)&&d.free(ship)>=qty,"Корабль или остаток изменился");ship.cargo[resource]=(ship.cargo[resource]??0)+qty;log("Пополнение трюма · "+ship.name);
        });break;
      }
      case "admin-category":{
        const name=text(get("name"),1,80);require(!store.categories.some(c=>c.name===name),"Такая категория уже существует");
        store.categories.push({id:id(),name,active:true});log("Создана категория · "+name);break;
      }
      case "admin-idea":{
        const row=store.ideas.find(i=>i.id===key),next=get("status");require(row&&Object.hasOwn(status,next),"Предложение или статус недоступны");
        row.status=next;log("Статус идеи · "+row.title);break;
      }
      case "admin-article":{
        const title=text(get("title"),1,100),group=text(get("group"),1,80),body=text(get("text"),1,4000);
        store.articles.push({id:id(),title,group,text:body});log("Публикация · "+title);break;
      }
    }
  }
  globalThis.AstraSocial={prepare,descriptor,click,submit:submitAction};
})();
