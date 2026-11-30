(() => {
  "use strict";
  const W=globalThis.AstraWorld,V=globalThis.AstraViews,G=globalThis.AstraGalaxy,S=globalThis.AstraSession,M=globalThis.AstraModules;
  const {key}=V;
  const uiKeys=["focus","inspect","focusStar","mapMode","camera","overlay","shipId","shipTabs","search","selectedSite","warehouseKey","warehouseKind","surfaceMode"];
  const root=document.getElementById("app"), status=document.getElementById("message");
  let timer=null, queued=false, speed=0, surfaceShip=null;
  let pointer=false;
  const home=W.data.ports[0];
  const app={
    account:null,spaces:null,ui:{},demo:null,shipId:null,focus:null,inspect:null,focusStar:home,
    mapMode:"galaxy",camera:{x:0,y:0,zoom:1},overlay:"",
    shipTabs:{},drafts:new Map(),search:"",
    selectedSite:null,warehouseKey:null,warehouseKind:"personal",surfaceMode:"walk",
    get ship(){return this.demo.ship(this.shipId);},
    defaultPort(){
      return this.demo.dock(this.ship)||W.portIndex.get(W.portKey(this.focusStar,"station"))?.key||W.portKey(home,"station");
    },
    systemMatches(){
      if(!this.search.trim())return [...new Set([this.focusStar,...W.data.ports,...this.demo.state.bookmarks])].map(id=>W.stars.get(id));
      const query=this.search.trim().toLocaleLowerCase("ru");
      const found=W.data.stars.filter(star=>(this.demo.state.portal.active||W.galaxyOf(star)==="edem")&&(W.starName(star.id).toLocaleLowerCase("ru").includes(query)||String(star.id)===query)).slice(0,14);
      for(const port of W.ports){
        if(found.length>=14)break;
        if((this.demo.state.portal.active||W.galaxyOf(W.stars.get(port.star))==="edem")&&port.name.toLocaleLowerCase("ru").includes(query)&&!found.some(star=>star.id===port.star))found.push(W.stars.get(port.star));
      }
      return found;
    },
    draft(id){if(!this.drafts.has(id))this.drafts.set(id,[]);return this.drafts.get(id);},
    routePreview(ship){
      try{return ship.job?.type==="route"?null:this.demo.quote(ship,this.draft(ship.id));}
      catch(error){return {error:error.message};}
    },
  };
  function reset(scenario,saved=null) {
    pause();
    Object.assign(app,{
      demo:W.demo(scenario,saved?.state,S.shared(),app.account.id,app.account.name),focusStar:home,mapMode:"galaxy",camera:{x:0,y:0,zoom:1},overlay:"",
      shipTabs:{},drafts:new Map(),search:"",selectedSite:null,
      warehouseKey:null,warehouseKind:"personal",surfaceMode:"walk",
    });
    app.spaces=saved?.ui.spaces??S.initialWorkspaces();
    app.ui=saved?.ui.local??{};
    app.shipId=app.demo.state.ships[0].id;
    app.focusStar=app.ship.star;
    app.inspect=key("system",app.focusStar);
    app.focus=key("overview");
    if(saved){
      for(const name of uiKeys){if(name in saved.ui)app[name]=saved.ui[name];}
      app.drafts=new Map(saved.ui.drafts??[]);
      if(!app.demo.ship(app.shipId))app.shipId=app.demo.state.ships[0].id;
    }
    surfaceShip=saved?.ui.surfaceShip??app.demo.state.ships.find(s=>s.position_mode==="parked"&&s.visited.manual)?.id??null;
    globalThis.AstraSocial?.prepare(app);
    status.textContent="";
    save();
    render();
  }
  function enter(account){
    app.account=account;
    const saved=S.data(account.id);
    reset(saved?.state.scenario??account.scenario,saved);
  }
  function save(){
    if(!app.account)return;
    const ui=Object.fromEntries(uiKeys.map(name=>[name,app[name]]));
    const snapshot=app.demo.snapshot();
    delete snapshot.markets;
    delete snapshot.quota;
    delete snapshot.names;
    delete snapshot.claims;
    delete snapshot.deliveries;
    delete snapshot.transferPayments;
    delete snapshot.portal;
    delete snapshot.settings;
    delete snapshot.listings;
    delete snapshot.dataOffers;
    delete snapshot.planetBuild;
    S.persist(app.account,snapshot,{...ui,drafts:[...app.drafts],spaces:app.spaces,surfaceShip,local:app.ui});
  }
  function leave(){
    pause();
    app.account=null;
    surfaceShip=null;
    render();
  }
  function approve(title,message,execute){
    const focus=document.activeElement;
    const modal=document.createElement("dialog");
    modal.innerHTML=`<form method="dialog"><h2>${V.X(title)}</h2><p>${V.X(message)}</p>
      <div class="inline"><button value="cancel" autofocus>Отмена</button><button value="confirm" class="primary">Подтвердить</button></div></form>`;
    document.body.append(modal);
    modal.addEventListener("close",()=>{
      modal.remove();
      if(focus?.isConnected)focus.focus();
      if(modal.returnValue==="confirm")perform(execute);
    },{once:true});
    modal.showModal();
  }
  function currentSpace(){return app.spaces.items.find(w=>w.id===app.spaces.active);}
  function chooseSpace(id){
    const space=app.spaces.items.find(w=>w.id===id);
    if(!space)throw Error("Пространство недоступно");
    app.spaces.active=id;
    if(space.shipId&&app.demo.ship(space.shipId))shipSelect(space.shipId,false);
    openRef("overview");
  }
  function pinned(id){
    const m=currentSpace().modules.find(item=>item.id===id);
    if(!m)throw Error("Модуль недоступен");
    const bound=m.shipId||currentSpace().shipId||app.shipId;
    if(M.shipModules.has(m.type)&&!app.demo.ship(bound))throw Error("Корабль недоступен. Измените привязку пространства или модуля.");
    const types={overview:["overview",""],map:["system",app.focusStar],fleet:["ship",bound],cargo:["cargo",bound],mining:["tasks",bound],operations:["tasks",app.shipId],market:["market",app.defaultPort()]};
    openRef(...types[m.type]);
  }
  function timeLabel(pulses){
    return [String(1+Math.floor(pulses/360000)).padStart(4,"0"),String(Math.floor(pulses/1000)%360).padStart(3,"0"),String(pulses%1000).padStart(3,"0")].join("·");
  }
  function pause(){clearInterval(timer);timer=null;speed=0;}
  function setSpeed(rate){
    pause();speed=rate;
    if(rate)timer=setInterval(()=>{
      try{S.ensureCurrent();if(!S.active()){leave();return;} app.demo.advance(rate);save();}
      catch(error){pause();announce(error.message,true);return;}
      const active=document.activeElement;
      if(pointer||active?.matches("input,select,textarea,summary")) queued=true;
      else render();
    },1000);
  }
  function announce(message,error=false){
    status.textContent=message;
    status.className=error?"error":"good";
  }
  function mountMaps(){
    for(const host of root.querySelectorAll("[data-map]")){
      const mode=host.dataset.map;
      if(mode==="planet"){
        const ship=app.demo.ship(+host.closest("[data-surface-ship]").dataset.surfaceShip);
        AstraMaps.mount(host,{demo:app.demo,mode,ship,camera:app.camera,
          buildKind:app.surfaceMode==="build"?app.ui.buildKind||"floor":null,rotation:app.ui.buildRotation||0,
          move:([x,y])=>{perform(()=>app.demo.surfaceAction(ship,x,y,"walk"),false);root.querySelector('[data-map="planet"] canvas')?.focus({preventScroll:true});},
          select:([x,y])=>perform(()=>app.demo.surfaceAction(ship,x,y,app.surfaceMode,{kind:app.ui.buildKind,rotation:app.ui.buildRotation}),false)});
      }else{
        const draft=app.routePreview(app.ship);
        AstraMaps.mount(host,{demo:app.demo, mode,ship:app.ship,camera:app.camera,focus:app.focusStar,overlay:app.overlay,preview:draft?.route,selectedSite:app.selectedSite,
          onCameraChange:()=>{try{save();}catch(error){announce(error.message,true);}},
          select:value=>{
            if(mode==="galaxy"){
              selectSystem(value);
            } else {
              app.selectedSite=value;
              const type=W.portIndex.has(W.portKey(app.focusStar,value))?"station":"site";
              openRef(type,W.portKey(app.focusStar,value));
            }
            try{S.ensureCurrent();save();render();}catch(error){announce(error.message,true);}
          }});
      }
    }
  }
  function render(){
    if(!app.account){root.innerHTML=M.login();return;}
    const former=root.querySelector(".galaxy-context");
    const current=root.querySelector(".galaxy-context [data-ref]")?.dataset.ref;
    const offset=current===app.inspect?former?.scrollTop??0:0;
    const previousFocus=document.activeElement;
    const data=previousFocus?.closest("button")?.outerHTML;
    const y=window.scrollY;
    const own=surfaceShip?app.demo.ship(surfaceShip):null;
    root.innerHTML=G.mast(app,timeLabel,speed)+
      `<main>${own?.position_mode==="parked"?G.surface(app,own):G.overview(app)}</main>`+
      '<footer>Локальная симуляция Astra Journey</footer>';
    mountMaps();
    const next=root.querySelector(".galaxy-context");
    if(next)next.scrollTop=offset;
    if(data&&previousFocus?.matches(":focus-visible")){
      const button=[...root.querySelectorAll("button")].find(candidate=>candidate.outerHTML===data);
      button?.focus({preventScroll:true});
    }
    if(Math.abs(window.scrollY-y)>2)window.scrollTo(0,y);
    queued=false;
  }
  function shipSelect(id, openDetails=true){
    const s=app.demo.ship(+id);
    if(!s)return;
    app.shipId=s.id;
    app.focusStar=s.star;
    app.selectedSite=null;
    app.inspect=key("system",s.star);
    app.warehouseKey=null;
    if(openDetails)openRef("ship",s.id);
  }
  function selectSystem(id){
    if(!W.stars.has(id))return;
    app.focusStar=id;
    app.selectedSite=null;
    const working=app.focus.startsWith("route:");
    const route=app.focus;
    openRef("system",id);
    if(working)app.focus=route;
  }
  function openRef(type,id=""){
    const ref=key(type,id);
    if(type==="ship"&&+id!==app.shipId)shipSelect(id,false);
    if(type==="system"){
      app.focusStar=+id||app.focusStar;
      app.selectedSite=null;
      app.inspect=ref;
    }
    if(type==="site"||type==="station") {
      const [star,site]=String(id).split("/");
      app.focusStar=+star;
      app.selectedSite=site;
      app.inspect=ref;
    }
    if(type==="comms"&&id)app.ui.channel=id;
    if(type==="guide"&&id)app.ui.article=id;
    surfaceShip=type==="planet"?+id||app.shipId:null;
    app.focus=ref;
  }
  function perform(fn,clear=true){
    try{
      S.ensureCurrent();
      if(clear)announce("");
      if(app.account&&!S.active()){leave();throw Error("Сессия закончилась. Войдите снова.");}
      fn();
      if(app.account)globalThis.AstraSocial?.prepare(app);
      save();
      if(!document.querySelector("dialog[open]"))render();
    }catch(error){announce(error.message,true);}
  }
  function clicked(button){
    const u=button.dataset,id=+u.id,d=app.demo,s=d?.ship(+u.ship||id)??(d?app.ship:null);
    if(u.action==="test-login"){enter(S.unlock(u.id));return;}
    if(!d)return;
    switch(u.action){
      case "logout":S.logout();leave();break;
      case "expire-session":S.expire();leave();announce("Сессия закончилась. Войдите снова.");break;
      case "space-create":
      case "space-copy":{
        if(app.spaces.items.length>=10)throw Error("Лимит 10 пространств");
        const old=currentSpace(),copy=u.action==="space-copy";
        const space=S.workspace(copy?[...old.name].slice(0,23).join("")+" · копия":"Новое пространство",copy?old.shipId:0);
        if(copy)space.modules=old.modules.map(m=>({...m,id:S.uuid()}));
        app.spaces.items.push(space);app.spaces.active=space.id;break;
      }
      case "space-default":app.spaces.default=currentSpace().id;break;
      case "space-order":{
        const items=app.spaces.items,i=items.indexOf(currentSpace()),j=i+Number(u.delta);
        if(j>=0&&j<items.length)[items[i],items[j]]=[items[j],items[i]];
        break;
      }
      case "space-remove":{
        if(app.spaces.items.length<2)throw Error("Последнее пространство удалить нельзя");
        const target=currentSpace();
        approve("Удалить пространство",`«${target.name}» и его привязки будут удалены.`,()=>{
          app.spaces.items=app.spaces.items.filter(w=>w.id!==target.id);
          if(app.spaces.default===target.id)app.spaces.default=app.spaces.items[0].id;
          app.spaces.active=app.spaces.default;
        });
        break;
      }
      case "open-pin":pinned(u.id);break;
      case "remove-pin":currentSpace().modules=currentSpace().modules.filter(m=>m.id!==u.id);break;
      case "fixture-chat":app.ui.delayNextChat=true;announce("Следующая отправка прервётся после приёма сообщения");break;
      case "fixture-price":app.ui.priceShock=true;announce("Следующая покупка льда проверит изменение цены");break;
      case "upgrade":d.upgrade();break;
      case "portal-travel":d.portalTravel(s,u.to);shipSelect(s.id,false);app.camera={x:0,y:0,zoom:1,center:s.star};openRef("system",s.star);break;
      case "delivery-action":{
        if(u.intent==="cancel")approve("Отменить договор","Груз вернётся на исходный склад. Зарезервированная награда вернётся в кошелёк.",()=>d.deliveryAction(s,u.id,u.intent));
        else d.deliveryAction(s,u.id,u.intent);
        break;
      }
      case "stop-mine":d.cancelMine(s);break;
      case "rescue":approve("Вызвать спасение",`Корабль «${s.name}» направится в ${W.starName(d.rescueTarget(s))}. Стоимость — 100 кр., время — 30 с.`,()=>d.rescue(s));break;
      case "open":openRef(u.type,u.id);break;
      case "ship":shipSelect(id);break;
      case "ship-tab":app.shipTabs[id]=u.tab;break;
      case "reset":approve("Сбросить прогресс","Прогресс и рабочие пространства текущего профиля будут сброшены.",()=>reset(d.state.scenario));return;
      case "advance":d.advance(+u.time);break;
      case "speed":setSpeed(+u.speed);break;
      case "overlay":app.overlay=app.overlay?"":"market";break;
      case "close-tool":app.focus=app.inspect;break;
      case "map-galaxy":app.mapMode="galaxy";surfaceShip=null;break;
      case "map-home":
        if(app.mapMode==="galaxy")app.camera={x:0,y:0,zoom:1,center:app.ship.star};
        openRef("system",app.ship.star);
        break;
      case "system-map":app.mapMode="system";openRef("system",id);break;
      case "focus-system":
        if(u.target==="route"){app.inspect=key("system",id);app.focusStar=id;app.selectedSite=null;app.camera.center=id;openRef("route",+u.ship);break;}
        app.camera.center=id;
        selectSystem(id);break;
      case "bookmark":{
        const list=d.state.bookmarks,index=list.indexOf(id);
        if(index>=0)list.splice(index,1);else list.push(id);
        break;
      }
      case "add-point":{
        const draft=app.draft(+u.ship),target=+u.star;
        d.require(draft.length<20,"Лимит — 20 точек");
        if(draft.at(-1)!==target){
          draft.push(target);
          announce("Точка маршрута · "+V.starName(target));
        }
        if(u.openRoute)openRef("route",+u.ship);
        break;
      }
      case "remove-point":app.draft(+u.ship).splice(+u.index,1);break;
      case "clear-route": app.draft(+u.ship).length=0;break;
      case "shift-point":{
        const list=app.draft(+u.ship),current=+u.index,next=current+(+u.delta);
        [list[current],list[next]]=[list[next],list[current]];
        break;
      }
      case "launch":d.route(s,app.draft(s.id));app.drafts.delete(s.id);announce("Перелёт начат. Используйте время симуляции для продвижения.");break;
      case "cancel-route":d.cancelRoute(s);announce("Текущий участок завершится. Следующие точки отменены.");break;
      case "refuel":d.refuel(s);break;
      case "scoop":d.scoop(s);break;
      case "move":d.require(app.ship.star===+u.star,"Выбранный корабль находится в другой системе");d.maneuver(app.ship,u.id,u.mode);break;
      case "mine":
        d.require(app.ship.star===+u.star,"Выбранный корабль находится в другой системе");
        d.mine(app.ship,d.visible(+u.star).find(o=>o.id===u.id),u.resource);break;
      case "scan":d.research(s);break;
      case "scan-pause":d.pauseResearch(s);break;
      case "data-buy":d.dataListing(s,null,"buy",{id});break;
      case "data-remove":d.dataListing(s,null,"remove",{id});break;
      case "listing-cancel":d.listing(s,id,null,"cancel");break;
      case "task-action":{
        if(u.intent==="cancel"){
          approve("Отменить задачу",`Автоматизация «${s.name}» остановится. Текущий манёвр завершится, погруженный товар останется в трюме.`,()=>d.taskAction(s,Number(u.task),u.intent));
        }else d.taskAction(s,Number(u.task),u.intent);
        break;
      }
      case "fit":d.fit(s,+u.index);break;
      case "sell-module":d.sellModule(s,+u.index);break;
      case "hull":d.buyHull(app.ship,u.id,u.key);break;
      case "reservation":d.reservation(app.ship,id,u.intent);break;
      case "land":{
        const pilotShip=app.ship;
        approve("Выход на поверхность",`Посадочная площадка · сектор ${u.sector}. Корабль «${pilotShip.name}» будет закреплён за визитом.`,()=>{
          d.land(pilotShip,+u.sector,true);openRef("planet",pilotShip.id);
        });break;
      }
      case "surface-turn":app.ui.buildRotation=((app.ui.buildRotation??0)+1)%4;break;
      case "surface-transition":d.surfaceTransition(s,u.intent,+u.sector);break;
      case "surface-recover":
        approve("Восстановить визит",`Пилот покинет сектор. Корабль «${s.name}» вернётся на орбиту.`,()=>{
          d.returnPlanet(s,true);surfaceShip=null;openRef("ship",s.id);
        });break;
      case "surface-mode":app.surfaceMode=u.mode;break;
      case "leave-surface":surfaceShip=null;openRef("system",app.focusStar);break;
      case "return":
        d.returnPlanet(s);
        surfaceShip=null;openRef("ship",s.id);break;
      case "read-all":d.state.notifications.forEach(item=>{item.unread=false;});break;
      case "note-delete":d.state.notifications=d.state.notifications.filter(n=>n.id!==id);break;
      case "note-read":{
        const item=d.state.notifications.find(n=>n.id===id);
        if(item){item.unread=false;if(item.ref)openRef(...item.ref);}
        break;
      }
      default:globalThis.AstraSocial?.click(app,u,{approve,openRef,announce});
    }
  }
  function submitted(f,submitter){
    const d=app.demo, u=f.dataset, values=new FormData(f), s=d.ship(+u.ship)??app.ship;
    const get=name=>values.get(name);
    switch(u.run){
      case "surface-catalog":app.ui.buildKind=get("kind");app.surfaceMode="build";break;
      case "portal-contribute":d.portalContribute(s,get("qty"));break;
      case "delivery-create":d.deliveryCreate(s,{to:get("port"),resource:get("resource"),quantity:get("qty"),reward:get("reward"),collateral:get("collateral"),hours:get("hours")});break;
      case "catalog":app.ui.catalog=String(get("q")??"").trim();break;
      case "scenario":{
        const scenario=get("scenario");
        approve("Подготовить стартовую ситуацию","Текущий прогресс этого профиля заменится выбранной ситуацией.",()=>reset(scenario));
        break;
      }
      case "space-switch":chooseSpace(get("id"));break;
      case "space-name":{
        const name=String(get("name")).normalize("NFC").trim();
        const length=[...new Intl.Segmenter("ru",{granularity:"grapheme"}).segment(name)].length;
        d.require(length>=1&&length<=32&&!/\p{Cc}/u.test(name),"Название пространства должно содержать от 1 до 32 знаков");
        currentSpace().name=name;break;
      }
      case "space-ship":{
        const id=Number(get("ship"));d.require(!id||d.ship(id),"Корабль недоступен");currentSpace().shipId=id;break;
      }
      case "pin":{
        const space=currentSpace(),type=get("type"),shipId=Number(get("ship"));
        d.require(space.modules.length<16,"Лимит 16 модулей");
        d.require(Object.hasOwn(M.moduleTypes,type)&&(!shipId||d.ship(shipId)),"Модуль или корабль недоступен");
        space.modules.push({id:S.uuid(),type,shipId:M.shipModules.has(type)?shipId:0});break;
      }
      case "discovery-name":{
        const name=String(get("name")),actor=app.account.id;
        approve("Дать имя открытию",`Имя «${name}» заменит прежнее, право пилота будет использовано.`,()=>d.renameDiscovery(+u.star,u.id,name,actor));
        break;
      }
      case "system-note":d.state.notes[u.star]=String(get("note")??"").trim().slice(0,300);break;
      case "system-search":app.search=String(get("search")??"");break;
      case "rename":{
        const name=String(get("name")).trim();
        d.require(name.length>=1&&name.length<=40,"Название должно содержать от 1 до 40 символов");
        s.name=name;
        break;
      }
      case "trade":{
        const intent=submitter?.value||"buy",qty=Number(get("qty")),quote=d.quoteOffer(u.key,u.resource);
        const expected=intent==="sell"?quote.sell:quote.buy;
        const description=`${V.resource(u.resource)} ×${qty} · ${qty*expected} кр. · ${s.name} · ${W.portIndex.get(u.key).name}.`;
        d.require(Number.isInteger(qty)&&qty>0,"Проверьте количество");
        app.ui.tradeQty={key:u.key,resource:u.resource,qty};
        approve({buy:"Купить ресурс",sell:"Продать ресурс",reserve:"Забронировать ресурс"}[intent],description,()=>{
          if(app.ui.priceShock&&u.resource==="water"&&intent!=="sell"){
            app.ui.priceShock=false;
            quote.buy+=6;
            try{S.ensureCurrent();save();render();}catch(error){announce(error.message,true);}
          }
          if(intent==="reserve")d.reserve(u.key,u.resource,qty,expected);
          else d.trade(s,u.key,u.resource,qty,intent,expected);
          app.ui.tradeQty=null;
        });
        break;
      }
      case "choose-port":openRef("market",get("key"));break;
      case "warehouse":app.warehouseKey=get("key");app.warehouseKind=get("kind");break;
      case "listing":d.listing(s,+u.id,get("qty"));break;
      case "listing-publish":d.listing(s,null,get("qty"),"publish",{key:u.key,resource:get("resource"),price:get("price")});break;
      case "data-publish":d.dataListing(s,u.key,"publish",{region:get("region"),price:get("price")});break;
      case "transfer":d.transfer(s,u.key,get("resource"),get("qty"),u.kind,get("direction"));break;
      case "transfer-batch":{
        const items=[...values].filter(([name,qty])=>name.startsWith("item-")&&Number(qty)>0).map(([name,qty])=>({id:name.slice(5),qty}));
        d.transferBatch(s,u.key,items,u.kind,get("direction"),S.uuid());break;
      }
      case "buy-module":d.buyModule(s,get("module"));break;
      case "plan-mine":d.plan(s,{kind:"mining",target:get("target"),resource:get("resource"),quantity:get("qty")});break;
      case "plan-haul":d.plan(s,{kind:"haul",from:get("from"),to:get("to"),resource:get("resource"),quantity:get("qty")});break;
      default:globalThis.AstraSocial?.submit(app,u,values,{approve,openRef,announce},submitter);
    }
  }
  root.addEventListener("click",event=>{
    const button=event.target.closest("button[data-action]");
    if(button)perform(()=>clicked(button));
  });
  root.addEventListener("submit",event=>{
    const form=event.target.closest("[data-run]");
    if(!form)return;
    event.preventDefault();
    if(form.dataset.run==="account"){
      const values=new FormData(form),action=event.submitter?.value||"login";
      if(form.inert)return;
      form.inert=true;
      S[action](String(values.get("name")),String(values.get("password"))).then(enter).catch(error=>announce(error.message,true)).finally(()=>{form.inert=false;});
      return;
    }
    perform(()=>submitted(form,event.submitter));
  });
  root.addEventListener("change",event=>{
    const {change}=event.target.dataset;
    if(change==="ship")perform(()=>shipSelect(event.target.value));
  });
  root.addEventListener("focusout",()=>{if(queued)requestAnimationFrame(()=>{
    if(!document.activeElement?.matches("input,select,textarea,summary")&&!pointer)render();
  });});
  root.addEventListener("pointerdown",()=>{pointer=true;});
  window.addEventListener("pointerup",()=>{pointer=false;});
  window.addEventListener("pointercancel",()=>{pointer=false;});
  window.addEventListener("resize",()=>{if(!pointer)render();});
  const account=S.active();
  if(account)enter(account);else render();
})();
