(() => {
  "use strict";
  const data = globalThis.AstraData,frontier=globalThis.AstraFrontier;
  if(frontier){
    data.stars.push(...frontier.stars);
    data.lanes.push(...frontier.lanes);
    Object.assign(data.sites,frontier.sites);
  }
  const galaxyOf=s=>s?.galaxy??"edem";
  const galaxyName=id=>id==="asterion"?"Астерион":"Эдем";
  const index = items => new Map(items.map(item => [item.id, item]));
  const stars = index(data.stars), resources = index(data.resources), hulls = index(data.hulls), equipment = index(data.equipment);
  const neighbors = new Map(data.stars.map(s => [s.id, []]));
  for (const {from, to} of data.lanes) {
    neighbors.get(from).push(to);
    neighbors.get(to).push(from);
  }
  const ports = [], portIndex = new Map(), home = data.ports[0];
  const portKey = (star, object) => `${star}/${object}`;
  const hash = text => {
    let value = 2166136261;
    for (const letter of text) value = Math.imul(value ^ letter.charCodeAt(0), 16777619);
    return value >>> 0;
  };
  const profiles = [
    ["Торговый узел", "iron manna water agni carbon silicon nectar electrum"],
    ["Металлургия", "iron orichalcum adamant carbon"],
    ["Материалы", "silicon carbon vajra adamant orichalcum"],
    ["Промышленность", "iron silicon adamant electrum vajra carbon"],
    ["Продукты", "manna nectar ambrosia water"],
    ["Агрокомплекс", "manna soma ambrosia water carbon"],
    ["Химический комплекс", "azoth carbon water soma silicon"],
    ["Энергетика", "agni azoth carbon water"],
  ];
  const specialties = {0:"orichalcum", 1:"ambrosia", 2:"azoth", 3:"vajra", 4:"orichalcum", 5:"ambrosia", 6:"azoth", 7:"vajra", "-1":"agni", "-2":"agni"};
  for (const star of data.stars) {
    for (const site of data.sites[star.id].filter(item => item.kind === "Орбитальная станция")) {
      const key = portKey(star.id, site.id);
      const core = (star.id === 1 || star.id === 5) && site.id === "station";
      const [profile, pool] = profiles[core ? 0 : hash(key) % profiles.length];
      const candidates = pool.split(" ").sort((a,b) => hash(key+a)-hash(key+b));
      const goods = core ? ["iron","manna","water","agni","nectar"] :
        candidates.slice(0, 2 + hash(key+"size") % (candidates.length-2));
      const offers = goods.map(id => {
        const specialty = specialties[star.region] === id;
        const base = resources.get(id).price;
        const price = (specialty ? Math.floor(base*2/3) : base) + star.id%5;
        return {resource:id, stock: specialty || id==="agni" ? 100 : 30, buy:price+2, sell:price};
      });
      const yard = core ? (star.id === 1 ? ["pilgrim","wanderer","vesper"] : ["pilgrim","forge","crucible"]) : [];
      const port = {key, star:star.id, object:site.id, name:site.name, profile, offers, yard};
      ports.push(port);
      portIndex.set(key, port);
    }
  }

  function path(from, to) {
    if (!stars.has(from) || !stars.has(to)) return null;
    const queue = [from], previous = new Map([[from,null]]);
    for (let i=0;i<queue.length;i++) {
      const id = queue[i];
      if (id === to) {
        const route = [];
        for (let step = to; step !== null; step = previous.get(step)) route.push(step);
        return route.reverse();
      }
      for (const next of neighbors.get(id)) {
        if (previous.has(next)) continue;
        previous.set(next,id);
        queue.push(next);
      }
    }
    return null;
  }

  const hullPrice = (id, key) => id === "pilgrim" ? hulls.get(id).price :
    Math.ceil(hulls.get(id).price*(100+hash(key)%11)/100);

  const scenarios = [
    ["starter", "Первый рейс", "Один Пилигрим в порту Эдема"],
    ["scout", "Разведка", "Три корабля и открытие систем"],
    ["miner", "Добыча", "Промышленный флот и квоты месторождений"],
    ["trader", "Торговля", "Межстанционные рейсы, резервы и склады"],
    ["parallel", "Параллельные операции", "Несколько бортов в разных фазах"],
    ["portal","Портал почти готов","Корабль у ядра, до активации не хватает 50 кр."],
    ["isolated","Недоступный маршрут","Корабль в изолированном компоненте"],
    ["funded","Владелец большого бюджета","Миллион кредитов на создание корпорации"],
  ];
  const names = ["Дозор","Вектор","Грань","Караван","Меридиан","Каскад","Перигей","Контур"];
  const planet = data.surface;
  const neighborSector=planet.geo.sectors.filter(s=>s.land>.6)[1]?.number??2;
  const firstSite = data.sites[home].find(site=>site.id==="asteroids");
  const nearPort = data.ports[1];
  let localNames={};
  const starName=id=>localNames[portKey(id,"system")]??stars.get(+id)?.name??"—";
  const objectName=(star,id,fallback)=>localNames[portKey(star,id)]??fallback;
  const firstStation=new Map(ports.map(p=>[p.star,p.key]));
  const idAmount = (container, id) => container[id] ?? 0;

  function demo(scenario = "parallel", saved, shared, accountId="51", accountName="Эхо") {
    const state = {
      scenario, seconds:0, tick:0, pulses:42318, credits:scenario==="starter"?1000:180000,
      company:scenario==="starter"?"Академия Эдема":"Корпорация-основатель 01",
      companyStorage: scenario!=="starter", companyBudget:25000, level:scenario==="starter"?1:20, xp:scenario==="starter"?0:2500,
      discoveries:{}, names:{}, notes:{}, taskHistory:[], logistics:[], tech:{}, claims:{}, planetBuild:{}, deliveries:[], transferPayments:{}, portal:{required:1000000,contributed:0,active:false},
      settings:{tickSeconds:10,dateStep:1,scanSeconds:1,revision:1},nextTick:10,
      known:new Set([home, ...(["trader","parallel","miner"].includes(scenario)?[nearPort]:[])]),
      scanned:{}, purchased:new Set(), dataOffers:[{id:3,owner:"Другой пилот",key:portKey(home,"station"),
        region:stars.get(data.ports[2]).region,systems:data.ports.slice(2,4).filter(id=>stars.get(id).region===stars.get(data.ports[2]).region),price:35}],
      ships:[], markets:{}, personal:{}, corporate:{}, quota:{}, reservations:[],
      listings:[{id:1,owner:"Другой пилот",key:portKey(home,"station"),resource:"iron",price:7,quantity:16},
        {id:2,owner:"Другой пилот",key:portKey(nearPort,"station"),resource:"agni",price:11,quantity:25}],
      notifications:[], ledger:[], chat:[], bookmarks:[home], projects:[], next:10,
    };
    const start = (type, i, star=home, object="station", mode="docked") => ({
      id: 41+i, name:names[i], type, star, object, position_mode:mode,
      fuel:hulls.get(type).fuel, cargo:{agni:8,iron:5},
      modules:[
        {id:"cargo-1-C",installed:true},
        {id:hulls.get(type).role==="Добывающий"?"extractor-ore-B":"extractor-universal-C",installed:true},
        {id:"scanner-C",installed:false}, {id:"cargo-2-C",installed:false},
      ], job:null, pausedScan:null, task:null, visited:null, scoopReady:0, reservedFuel:0, queue:[],
    });
    const roster = {
      starter:["pilgrim"], scout:["pilgrim","wanderer","astra"], miner:["pilgrim","forge","crucible"],
      trader:["pilgrim","ark","hermes","atlas"], parallel:["pilgrim","wanderer","forge","ark","astra","hermes","vesper","crucible"],
    }[scenario] ?? ["pilgrim"];
    state.ships = roster.map((type,i) => start(type,i));
    if (scenario !== "starter") {
      state.personal[portKey(home,"station")] = {iron:40, agni:30, water:22};
      state.personal[portKey(nearPort,"station")] = {water:14, iron:12};
      state.corporate[portKey(home,"station")] = {iron:90, silicon:30};
      state.projects.push({name:"Посадочный сектор", sector:planet.geo.sectors.find(s=>s.land>.6)?.number??1, stage:"Действующая площадка", storage:{iron:20}});
    }

    function ship(id) { return state.ships.find(item=>item.id===id); }
    function market(key) {
      const port = portIndex.get(key);
      if (!port) return null;
      return state.markets[key] ??= {offers:structuredClone(port.offers), credits:100000,
        yard:Object.fromEntries(port.yard.map(id=>[id,2]))};
    }
    function note(text,ref) {
      state.notifications.unshift({id:state.next++,text,ref,at:state.seconds,unread:true});
      if(state.notifications.length>120)state.notifications.length=120;
    }
    function finance(amount, description) {
      state.credits += amount;
      state.ledger.unshift({amount, description, at:state.seconds, balance:state.credits});
    }
    function specs(s) {
      const base = hulls.get(s.type);
      const mods = s.modules.filter(m=>m.installed).map(m=>equipment.get(m.id));
      const cargo = base.cargo-10+mods.reduce((n,m)=>n+(m.effects.cargo_bonus??0),0);
      const drive = mods.find(m=>m.kind==="drive")?.effects.jump_percent??0;
      const scan = mods.find(m=>m.kind==="scanner")?.effects.scan_percent??0;
      return {...base,cargo,jump_seconds:Math.max(1,Math.ceil(base.jump_seconds*(100-drive)/100)),
        scan_seconds:Math.max(1,Math.ceil(state.settings.scanSeconds*(100-scan)/100)), scoop:mods.find(m=>m.kind==="scoop")?.effects.scoop_rate??0, slots:mods.reduce((n,m)=>n+m.size,0)};
    }
    function used(s) {
      return Object.values(s.cargo).reduce((sum,n)=>sum+n,0)+
        s.modules.filter(m=>!m.installed).reduce((sum,m)=>sum+equipment.get(m.id).size,0);
    }
    function free(s) { return specs(s).cargo-used(s)-(s.job?.type==="mine"?s.job.qty:0); }
    function dock(s) { return s.position_mode==="docked" && !s.job?.moving ? portKey(s.star,s.object) : null; }
    const busy = s => !!s.job || s.position_mode==="parked";
    const require = (ok,message) => { if (!ok) throw new Error(message); };
    function idle(s, fromTask = false) {
      require(!busy(s), s.position_mode==="parked"?"Сначала вернитесь с поверхности":"Дождитесь завершения операции или приостановите её");
      require(fromTask || s.task?.status!=="running", "Сначала приостановите задачу планировщика");
    }
    function stationary(s) {
      require(s.position_mode!=="parked" && !s.job?.moving,"Корабль в пути или на поверхности");
      require(s.task?.status!=="running","Сначала приостановите задачу планировщика");
    }
    function amount(value) {
      const n = Number(value);
      require(Number.isSafeInteger(n)&&n>0,"Укажите положительное целое количество");
      return n;
    }
    function visible(star) {
      const all = data.sites[star] ?? [];
      const found=state.known.has(star)?all:all.filter((obj,i)=>obj.kind==="Орбитальная станция"||state.scanned[star]>i);
      return found.map(site=>({...site,name:objectName(star,site.id,site.name)}));
    }
    function quote(s, waypoints) {
      require(waypoints.length>0 && waypoints.length<=20,"Укажите от 1 до 20 точек маршрута");
      const route = [s.star];
      for (const point of waypoints) {
        require(state.portal.active||galaxyOf(stars.get(point))==="edem","Галактика ещё закрыта");
        const segment = path(route.at(-1),point);
        require(segment,"Нет допустимого маршрута по гиперлиниям");
        route.push(...segment.slice(1));
      }
      const hull = specs(s);
      return {route, seconds:(route.length-1)*hull.jump_seconds, fuel:(route.length-1)*hull.jump_fuel};
    }
    function nextJump(s,points){
      const [to,...rest]=points;
      const lane=path(s.star,to),hull=specs(s),fuel=(lane.length-1)*hull.jump_fuel;
      s.fuel-=fuel;
      s.reservedFuel-=fuel;
      s.job={type:"route",moving:true,path:lane,index:0,to,remaining:rest,start:state.seconds,
        until:state.seconds+(lane.length-1)*hull.jump_seconds};
      s.position_mode="space";
      s.object="";
    }
    function route(s,points,fromTask=false){
      idle(s,fromTask);
      const estimate=quote(s,points);
      require(estimate.route.length>1,"Корабль уже в этой системе");
      require(s.fuel>=estimate.fuel,"Недостаточно топлива на маршрут");
      const clean=points.filter((to,index)=>to!==(index?points[index-1]:s.star));
      s.reservedFuel=estimate.fuel;
      nextJump(s,clean);
    }
    function cancelRoute(s){
      require(s.job?.type==="route","Маршрут не выполняется");
      s.job.remaining=[];
      s.reservedFuel=0;
    }
    function rescueTarget(s){
      const queue=[s.star],previous=new Map([[s.star,null]]);
      for(let i=0;i<queue.length;i++){
        const id=queue[i];
        if(firstStation.has(id))return id;
        for(const next of neighbors.get(id)??[]){
          if(!previous.has(next)){previous.set(next,id);queue.push(next);}
        }
      }
      return null;
    }
    function rescue(s){
      idle(s);
      const to=rescueTarget(s);
      require(to,"В этом компоненте карты нет доступного порта");
      require(state.credits>=100,"Недостаточно кредитов");
      finance(-100,"Спасательная операция");
      s.fuel=Math.max(s.fuel,10);s.reservedFuel=0;s.position_mode="space";s.object="";
      s.job={type:"route",moving:true,path:path(s.star,to),index:0,to,remaining:[],start:state.seconds,until:state.seconds+30};
    }
    function upgrade(){
      const cost=state.level*100;
      require(state.xp>=cost&&state.credits>=cost,"Недостаточно опыта или кредитов");
      state.xp-=cost;finance(-cost,"Повышение стажа");state.level++;
    }
    function renameDiscovery(star,id,name,actor){
      const key=portKey(star,id),record=state.discoveries[star];
      name=name.normalize("NFC").trim().replace(/ +/g," ");
      require([...name].length>=1&&[...name].length<=40&&!/\p{Cc}/u.test(name),"Имя должно содержать от 1 до 40 знаков");
      require(state.claims[star]===actor&&record?.[id]==="available","Право на имя недоступно или уже использовано");
      const eq=value=>value.toLocaleLowerCase("ru")===name.toLocaleLowerCase("ru");
      require(!Object.entries(state.names).some(([k,n])=>k!==key&&eq(n))&&
        !data.stars.some(n=>n.id!==star&&eq(n.name)),"Такое имя уже используется");
      state.names[key]=name;record[id]="used";
    }
    function maneuver(s,target,mode,fromTask=false) {
      idle(s,fromTask);
      const site=visible(s.star).find(item=>item.id===target);
      require(site,"Объект ещё недоступен для навигации");
      require(mode==="approach" || mode==="docked" && site.kind==="Орбитальная станция" || mode==="orbit" && site.details,
        "Режим недоступен для объекта");
      require(s.object!==target || s.position_mode!==mode,"Корабль уже на месте");
      require(s.fuel>=1,"Недостаточно топлива для манёвра");
      s.fuel--;
      s.position_mode="space";
      s.job={type:"move",moving:true,target,mode,start:state.seconds,until:state.seconds+5};
    }

    function quota(s, target, id) {
      const common=`${s.star}/${target.planet}/*`, rare=`${s.star}/${target.planet}/${id}`;
      const remaining = 5000-(state.quota[common]??0);
      const rareRemaining = resources.get(id)?.rarity==="Редкий" ?
        300+hash(`${s.star}:${target.planet}:${id}`)%301-(state.quota[rare]??0) : Infinity;
      return {remaining:Math.min(remaining,rareRemaining), common,rare:Number.isFinite(rareRemaining)?rare:null};
    }
    const accepts = (kind,id) => kind==="universal" ||
      (kind==="ice"?["water","azoth"].includes(id):kind==="gas"?["agni","carbon"].includes(id):
        kind==="ore"&&!["water","azoth","agni","manna","ambrosia"].includes(id));
    function yieldFor(s,target,id) {
      let best=0;
      for (const m of s.modules.filter(m=>m.installed).map(m=>equipment.get(m.id))) {
        const kind=m.effects.extractor;
        if (!kind||!accepts(kind,id)) continue;
        const grade=1+(s.star*13+target.planet*7)%5;
        const base=kind==="universal"?3:4+Math.min(2,Math.floor((Math.floor(target.concentration/20)+grade)/4));
        best=Math.max(best,base+specs(s).mining_bonus+m.effects.yield_bonus);
      }
      return best;
    }
    function mine(s,target,id,fromTask=false,limit=Infinity) {
      idle(s,fromTask);
      require(state.known.has(s.star),"Сначала исследуйте систему");
      require(target?.resources?.includes(id),"Ресурс отсутствует на объекте");
      require(s.object===target.id && ["approach","orbit"].includes(s.position_mode),"Приблизьтесь к месторождению");
      const yields=Math.min(yieldFor(s,target,id),limit);
      require(yields>0,"Установите совместимый добытчик");
      require(free(s)>=yields,"Трюм заполнен");
      const remaining=quota(s,target,id),qty=Math.min(yields,remaining.remaining);
      require(qty>0,"Квота месторождения исчерпана");
      for(const key of [remaining.common,remaining.rare].filter(Boolean)) state.quota[key]=idAmount(state.quota,key)+qty;
      s.job={type:"mine",resource:id,qty,target:target.id,quotaKeys:[remaining.common,remaining.rare].filter(Boolean),quotaWindow:Math.floor(state.seconds/18000),start:state.seconds,until:state.nextTick};
    }
    function cancelMine(s){
      const job=s.job;
      require(job?.type==="mine","Нет активной добычи");
      if(Math.floor(state.seconds/18000)===job.quotaWindow){
        for(const key of job.quotaKeys)state.quota[key]=Math.max(0,(state.quota[key]??0)-job.qty);
      }
      if(s.task?.status==="running"){s.task.status="paused";s.task.reason="Добыча остановлена пилотом";}
      s.job=null;
    }
    function research(s) {
      idle(s);
      if (s.pausedScan) {
        require(s.star===s.pausedScan.star,"Вернитесь в систему исследования");
        require(!state.known.has(s.star),"Система уже исследована");
        s.job=s.pausedScan;
        s.pausedScan=null;
        s.job.until=state.seconds+specs(s).scan_seconds;
        return;
      }
      require(!state.known.has(s.star),"Система уже исследована");
      require(!state.ships.some(other=>(other.job?.type==="scan"&&other.job.star===s.star)||other.pausedScan?.star===s.star),"Здесь уже работает другой корабль");
      require(state.credits>=10,"Недостаточно кредитов на запуск исследования");
      finance(-10,"Исследование системы");
      s.job={type:"scan",star:s.star,total:data.sites[s.star].length,until:state.seconds+specs(s).scan_seconds};
    }

    function pauseResearch(s) {
      require(s.job?.type==="scan","Нет активного исследования");
      s.pausedScan=s.job;
      s.job=null;
    }

    const isOwn=offer=>offer.ownerId===accountId;
    function offerId(){
      if(!shared)return state.next++;
      shared.nextOffer=(shared.nextOffer??1000)+1;
      return shared.nextOffer;
    }
    function creditOther(owner,amount,description){
      if(owner)(state.transferPayments[owner]??=[]).push({amount,description});
    }
    function surveyedRegions() {
      return [...new Set([...state.known].filter(id=>!state.purchased.has(id)).map(id=>stars.get(id).region))];
    }

    function dataListing(s,key,action,options) {
      if(action==="publish"){
        require(dock(s)===key,"Для публикации состыкуйтесь с этой станцией");
        const price=amount(options.price), region=Number(options.region);
        require(price<=1000000,"Цена превышает 1 000 000 CR");
        const systems=[...state.known].filter(id=>!state.purchased.has(id)&&stars.get(id).region===region);
        require(systems.length,"Нет собственных исследований в этом регионе");
        state.dataOffers.push({id:offerId(),ownerId:accountId,owner:accountName,key,region,systems,price});
        note("Данные исследований выставлены на продажу");
        return;
      }
      const offer=state.dataOffers.find(item=>item.id===options.id);
      require(offer,"Предложение отсутствует");
      if(action==="remove"){
        require(isOwn(offer),"Можно снять только своё предложение");
        state.dataOffers.splice(state.dataOffers.indexOf(offer),1);
        return;
      }
      require(!isOwn(offer) && dock(s)===offer.key,"Прибудьте на станцию продажи данных");
      const fresh=offer.systems.filter(id=>!state.known.has(id));
      require(fresh.length,"Все сведения уже известны");
      require(state.credits>=offer.price,"Недостаточно кредитов");
      finance(-offer.price,"Покупка данных исследований");
      creditOther(offer.ownerId,offer.price,"Продажа разведданных");
      for(const id of fresh){state.known.add(id);state.purchased.add(id);}
      note("Новые сведения о системах доступны в атласе");
    }

    function refuel(s) {
      stationary(s);
      require(s.fuel<specs(s).fuel,"Бак полон");
      require(idAmount(s.cargo,"agni")>=1,"Нужен водород в трюме");
      s.cargo.agni--;
      s.fuel=Math.min(specs(s).fuel,s.fuel+5);
      note(`${s.name} · заправка из трюма`);
    }
    function scoop(s) {
      idle(s);
      const hull=specs(s);
      require(hull.scoop>0,"Установите топливозаборник");
      require(!dock(s),"Топливозаборник работает в открытом космосе");
      require(s.fuel<hull.fuel,"Бак полон");
      require(state.seconds>=s.scoopReady,"Топливозаборник остывает");
      s.fuel=Math.min(hull.fuel,s.fuel+hull.scoop);
      s.scoopReady=state.seconds+10;
      note(`${s.name} · сбор звёздного ветра`);
    }
    function quoteOffer(key,id) {
      const offer=market(key)?.offers.find(item=>item.resource===id);
      require(offer,"Отсутствует в ассортименте станции");
      return offer;
    }
    function trade(s,key,id,quantity,action,expected) {
      stationary(s);
      require(dock(s)===key,"Для сделки состыкуйтесь с этой станцией");
      const q=amount(quantity), offer=quoteOffer(key,id), m=market(key);
      expectPrice(action==="buy"?offer.buy:offer.sell,expected);
      if(action==="buy"){
        require(offer.stock>=q,"Недостаточно товара");
        require(free(s)>=q,"Недостаточно места в трюме");
        const cost=offer.buy*q;
        require(state.credits>=cost,"Недостаточно кредитов");
        offer.stock-=q;
        s.cargo[id]=idAmount(s.cargo,id)+q;
        m.credits+=cost;
        finance(-cost,`Покупка · ${resources.get(id).name} ×${q}`);
      }else{
        const cost=offer.sell*q;
        require(idAmount(s.cargo,id)>=q,"Недостаточно груза");
        require(m.credits>=cost,"Недостаточно кредитов у станции");
        offer.stock+=q;
        s.cargo[id]-=q;
        m.credits-=cost;
        finance(cost,`Продажа · ${resources.get(id).name} ×${q}`);
      }
    }
    function expectPrice(actual,expected){
      require(expected===undefined||actual===expected,`Цена изменилась с ${expected} до ${actual} кр. за единицу. Проверьте итог и подтвердите заново.`);
    }
    function reserve(key,id,quantity,expected) {
      const q=amount(quantity), offer=quoteOffer(key,id), cost=q*offer.buy;
      expectPrice(offer.buy,expected);
      require(offer.stock>=q&&state.credits>=cost,"Недостаточно запаса или кредитов");
      offer.stock-=q;
      finance(-cost,"Бронирование товара");
      state.reservations.push({id:state.next++,key,resource:id,qty:q,cost,until:state.seconds+72*3600,status:"reserved"});
    }
    function reservation(s,id,action) {
      const order=state.reservations.find(item=>item.id===id);
      require(order?.status==="reserved","Бронь уже завершена");
      if(action==="collect"){
        stationary(s);
        require(dock(s)===order.key,"Состыкуйтесь со станцией брони");
        require(free(s)>=order.qty,"Недостаточно места в трюме");
        s.cargo[order.resource]=idAmount(s.cargo,order.resource)+order.qty;
        market(order.key).credits+=order.cost;
        order.status="collected";
      } else {
        quoteOffer(order.key,order.resource).stock+=order.qty;
        finance(order.cost,"Возврат брони");
        order.status="cancelled";
      }
    }
    function listing(s,id,quantity,action="buy",options={}) {
      const offer=state.listings.find(item=>item.id===id);
      if(action==="publish"){
        require(dock(s)===options.key,"Для продажи состыкуйтесь с этой станцией");
        const q=amount(quantity), price=amount(options.price);
        require(resources.has(options.resource)&&price<=1000000,"Проверьте ресурс и цену");
        const warehouse=state.personal[options.key]??{};
        require(idAmount(warehouse,options.resource)>=q,"Сначала поместите товар на персональный склад");
        warehouse[options.resource]-=q;
        state.listings.push({id:offerId(),owner:accountName,ownerId:accountId,key:options.key,resource:options.resource,price,quantity:q});
        note("Товар выставлен на продажу");
        return;
      }
      require(offer?.quantity>0,"Предложение уже закрыто");
      if(action==="cancel"){
        require(isOwn(offer),"Можно отменить только своё предложение");
        const warehouse=state.personal[offer.key]??={};
        warehouse[offer.resource]=idAmount(warehouse,offer.resource)+offer.quantity;
        offer.quantity=0;
        return;
      }
      const q=amount(quantity);
      require(!isOwn(offer)&&offer.quantity>=q&&state.credits>=q*offer.price,"Недостаточно товара или кредитов");
      const warehouse=state.personal[offer.key]??={};
      offer.quantity-=q;
      warehouse[offer.resource]=idAmount(warehouse,offer.resource)+q;
      finance(-q*offer.price,"Сделка с другим пилотом · товар на вашем складе в порту продавца");
      creditOther(offer.ownerId,q*offer.price,"Продажа по ордеру");
    }
    function stock(kind,key) { return (kind==="corporate"?state.corporate:state.personal)[key]??{}; }
    function transferBatch(s,key,items,kind,direction,requestId,fromTask=false){
      const digest=JSON.stringify({ship:s.id,key,items,kind,direction});
      const prior=requestId&&state.logistics.find(row=>row.id===requestId);
      if(prior){require(prior.digest===digest,"Этот перенос уже подтверждён с другими параметрами");return prior;}
      if(!fromTask)stationary(s);
      require(dock(s)===key,"Для переноса нужна стыковка с этим складом");
      require(kind!=="corporate"||state.companyStorage&&(direction==="store"||state.companyWithdraw!==false),"Нет права на эту операцию корпоративного склада");
      require(items.length>=1&&items.length<=resources.size,"Выберите ресурсы");
      const collection=kind==="corporate"?state.corporate:state.personal;
      const warehouse=collection[key]??{};
      const from=direction==="store"?s.cargo:warehouse,to=direction==="store"?warehouse:s.cargo;
      const checked=items.map(({id,qty})=>({id,qty:amount(qty)}));
      require(new Set(checked.map(item=>item.id)).size===checked.length,"Ресурсы в переносе не должны повторяться");
      for(const {id,qty} of checked){
        require(resources.has(id)&&qty<=100000,"Проверьте ресурс и количество");
        require(idAmount(from,id)>=qty,"Недостаточный остаток в источнике");
        require(idAmount(to,id)+qty<=1000000000,"Склад заполнен");
      }
      require(direction==="store"||free(s)>=checked.reduce((sum,{qty})=>sum+qty,0),"Недостаточно места в трюме");
      for(const {id,qty} of checked){from[id]-=qty;to[id]=idAmount(to,id)+qty;}
      collection[key]=warehouse;
      const row={id:requestId||String(state.next++),digest,ship:s.name,at:state.seconds,key,kind,direction,items:checked};
      state.logistics.unshift(row);
      return row;
    }
    function transfer(s,key,id,qValue,kind,direction,fromTask=false){
      return transferBatch(s,key,[{id,qty:qValue}],kind,direction,null,fromTask);
    }
    function fit(s,index) {
      idle(s);
      require(dock(s),"Для переоснащения требуется стыковка");
      const slot=s.modules[index], item=equipment.get(slot?.id);
      require(item,"Модуль не найден");
      if (!slot.installed) {
        require(specs(s).slots+item.size<=specs(s).module_limit,"Не хватает места под оборудование");
        require(item.kind==="cargo" || !s.modules.some(other=>{
          if(!other.installed) return false;
          const active=equipment.get(other.id);
          return active.kind===item.kind&&(item.kind!=="extractor"||active.effects.extractor===item.effects.extractor);
        }),"Такой подтип уже установлен");
      }
      slot.installed=!slot.installed;
      if(free(s)<0){ slot.installed=!slot.installed; throw new Error("После переоснащения груз не поместится"); }
      note(`${s.name} · оснащение обновлено`);
    }
    function buyModule(s,id) {
      stationary(s);
      require(dock(s)===portKey(home,"station"),"Оборудование продаётся в стартовом порту");
      const item=equipment.get(id);
      require(item&&state.credits>=item.price&&free(s)>=item.size,"Недостаточно кредитов или места в трюме");
      s.modules.push({id,installed:false,paid:item.price});
      finance(-item.price,`Оснащение · ${item.name}`);
    }
    function sellModule(s,index){
      idle(s);
      require(dock(s),"Состыкуйтесь со станцией");
      require(s.modules[index]&&!s.modules[index].installed,"Сначала снимите модуль");
      const [item]=s.modules.splice(index,1);
      finance(Math.floor((item.paid??0)/2),"Продажа оснащения");
    }
    const fleetLimit=()=>state.level<=5?2:state.level<=10?3:state.level<=16?4:state.level<=25?6:7;
    function buyHull(s,id,key) {
      stationary(s);
      require(dock(s)===key,"Состыкуйтесь с верфью");
      const hull=hulls.get(id), yard=market(key).yard;
      require(hull&&yard[id]>0,"Нет корпуса на верфи");
      const price=hullPrice(id,key);
      require(state.credits>=price,"Недостаточно кредитов");
      require(state.level>=hull.required_level,"Недостаточно стажа пилота");
      require(state.ships.length<fleetLimit(),`Лимит флота · ${fleetLimit()} кораблей`);
      yard[id]--;
      const next=start(id,state.ships.length,s.star,s.object);
      next.id=Math.max(...state.ships.map(s=>s.id))+1;
      next.name=hull.name;
      next.cargo={};
      state.ships.push(next);
      finance(-price,`Куплен корпус · ${hull.name}`);
    }

    function portalContribute(s,quantity){
      idle(s);
      const q=amount(quantity),p=state.portal;
      require(!p.active&&q<=p.required-p.contributed,"Вклад вне остатка до активации");
      require(state.credits>=q,"Недостаточно кредитов");
      finance(-q,"Вклад в портал");p.contributed+=q;
      if(p.contributed>=p.required){p.active=true;note("Открыта галактика Астерион",["portal",""]);}
    }
    function portalTravel(s,to){
      idle(s);
      const here=galaxyOf(stars.get(s.star));
      require(state.portal.active&&frontier&&["asterion","edem"].includes(to)&&to!==here,"Выберите другую открытую галактику");
      require(frontier.cores[here].includes(s.star)||s.star===frontier.entry,"Прибудьте в систему у чёрной дыры");
      s.star=to==="asterion"?frontier.entry:frontier.cores.edem[0];s.object="entry";s.position_mode="approach";s.reservedFuel=0;
      note(`${s.name} · ${galaxyName(to)}`,["system",s.star]);
    }
    function deliveryCreate(s,input){
      stationary(s);
      const from=dock(s),fromPort=portIndex.get(from),toPort=portIndex.get(input.to),item=resources.get(input.resource);
      const quantity=amount(input.quantity),reward=amount(input.reward),collateral=amount(input.collateral),hours=amount(input.hours);
      require(fromPort&&toPort&&from!==input.to&&path(fromPort.star,toPort.star),"Нужны стыковка и достижимый порт назначения");
      require(item&&quantity<=specs(s).cargo&&hours<=168&&collateral>=quantity*item.price&&collateral<=100000000,"Проверьте срок, груз и обеспечение");
      const stock=state.personal[from]??{};
      require(idAmount(stock,item.id)>=quantity&&state.credits>=reward,"Недостаточно груза на складе или средств на награду");
      finance(-reward,"Обеспечено вознаграждение доставки");stock[item.id]-=quantity;
      const order={id:`${accountId}/${state.next++}`,owner:accountId,from,to:input.to,resource:item.id,quantity,reward,collateral,
        deadline:state.seconds+hours*3600,status:"open"};
      state.deliveries.push(order);return order;
    }
    function deliveryAction(s,id,action){
      stationary(s);
      const order=state.deliveries.find(row=>row.id===id);
      require(order,"Заказ недоступен");
      const {resource,quantity,collateral,reward,from,to,owner}=order;
      if(action==="cancel"){
        require(owner===accountId&&order.status==="open","Нельзя отменить принятый заказ");
        const stock=state.personal[from]??={};stock[resource]=idAmount(stock,resource)+quantity;
        finance(reward,"Заказ отменён · вознаграждение возвращено");order.status="cancelled";return;
      }
      require(state.seconds<order.deadline,"Срок доставки истёк");
      if(action==="accept"){
        require(owner!==accountId&&order.status==="open","Заказ уже недоступен");
        require(dock(s)===from&&free(s)>=quantity,"Состыкуйтесь у отправителя и освободите трюм");
        require(state.credits>=collateral,"Недостаточно средств для обеспечения");
        finance(-collateral,"Обеспечение доставки");
        s.cargo[resource]=idAmount(s.cargo,resource)+quantity;
        Object.assign(order,{carrier:accountId,ship:s.id,status:"carrying"});return;
      }
      if(action==="bot"){
        require(owner===accountId&&order.status==="open","Заказ недоступен");
        const seconds=30+5*path(portIndex.get(from).star,portIndex.get(to).star).length;
        require(state.seconds+seconds<=order.deadline,"Перевозчик не успеет в срок");
        Object.assign(order,{status:"bot",arrival:state.seconds+seconds});return;
      }
      require(order.status==="carrying"&&order.carrier===accountId&&order.ship===s.id&&dock(s)===to&&idAmount(s.cargo,resource)>=quantity,
        "Доставьте груз тем же кораблём на назначенную станцию");
      s.cargo[resource]-=quantity;
      (state.transferPayments[owner]??=[]).push({to,resource,quantity});
      finance(reward+collateral,"Доставка · награда и возврат обеспечения");order.status="completed";
    }
    function plan(s,options){
      require(state.ships.reduce((n,ship)=>n+ship.queue.length+(ship.task?1:0),0)<20,"В очереди уже 20 задач");
      require(s.position_mode!=="parked","Вернитесь с поверхности");
      const task={...options,id:state.next++,quantity:amount(options.quantity??(options.kind==="mining"?30:1)),progress:0,
        status:"queued",star:s.star,phase:options.kind==="mining"?"К месторождению":"Забор груза"};
      require(task.quantity<=100000,"Слишком большое количество");
      if(options.kind==="mining"){
        const target=visible(s.star).find(o=>o.id===options.target);
        require(state.known.has(s.star)&&target?.resources.includes(options.resource),"Выберите ресурс изученного месторождения");
      }else require(portIndex.has(options.from)&&portIndex.has(options.to)&&options.from!==options.to,"Выберите два разных порта");
      require(resources.has(options.resource),"Неизвестный ресурс");
      s.queue.push(task);
      taskStep(s);
      return task;
    }
    function finishTask(s,status){
      const task=s.task;
      if(!task)return;
      state.taskHistory.unshift({...task,ship:s.name,status});
      s.task=null;
    }
    function taskAction(s,id,action){
      const isCurrent=s.task?.id===id,task=isCurrent?s.task:s.queue.find(row=>row.id===id);
      require(task,"Задача недоступна");
      if(action==="cancel"){
        if(isCurrent)finishTask(s,"cancelled");
        else{s.queue=s.queue.filter(row=>row!==task);state.taskHistory.unshift({...task,ship:s.name,status:"cancelled"});}
      }else if(action==="pause"){task.status="paused";task.reason="Остановлено пилотом";}
      else if(action==="resume"){task.status=isCurrent?"running":"queued";task.reason="";taskStep(s);}
      else if(!isCurrent){
        const i=s.queue.indexOf(task),j=action==="activate"?0:action==="raise"?i-1:i+1;
        if(j>=0&&j<s.queue.length){s.queue.splice(i,1);s.queue.splice(j,0,task);}
        if(action==="activate")task.status="queued";
      }
    }
    function taskStep(s){
      if(s.job||s.position_mode==="parked")return;
      if(!s.task&&s.queue[0]?.status==="queued"){
        s.task=s.queue.shift();s.task.status="running";
      }
      const task=s.task;
      if(!task||task.status!=="running")return;
      try{
        if(task.kind==="mining"){
          if(task.progress>=task.quantity){task.phase="Добыто";finishTask(s,"done");return;}
          require(s.star===task.star,"Корабль покинул систему задания");
          const target=visible(s.star).find(item=>item.id===task.target);
          require(target,"Месторождение недоступно");
          if(s.object!==target.id){task.phase="К месторождению";maneuver(s,target.id,"approach",true);}
          else {task.phase="Добыча";mine(s,target,task.resource,true,task.quantity-task.progress);}
          return;
        }
        const key=task.loaded?task.to:task.from,port=portIndex.get(key);
        if(s.star!==port.star){task.phase=task.loaded?"Доставка":"Рейс за грузом";route(s,[port.star],true);return;}
        if(dock(s)!==key){task.phase="Стыковка";maneuver(s,port.object,"docked",true);return;}
        transfer(s,key,task.resource,task.quantity,"personal",task.loaded?"store":"take",true);
        if(task.loaded){task.progress=task.quantity;task.phase="Доставлено";finishTask(s,"done");return;}
        task.loaded=true;
        task.phase="Груз принят";
        taskStep(s);
      }catch(error){task.status="paused";task.reason=error.message;note(`${s.name} · ${error.message}`,["tasks",s.id]);}
    }
    function land(s,sector,manual=false){
      idle(s);
      require(!state.ships.some(other=>other!==s&&other.position_mode==="parked"&&other.visited.manual),
        "Сначала завершите открытый планетарный визит");
      require(s.star===planet.star&&s.object===planet.site&&s.position_mode==="orbit","Выйдите на орбиту планеты с площадкой");
      require(state.projects.some(item=>item.sector===sector&&item.stage!=="Строится"),"В этом секторе нет доступной площадки");
      s.position_mode="parked";
      s.visited={sector,pad:sector,x:.5,y:.5,buildings:state.planetBuild[sector]??=[],pending:null,manual};
      note(`${s.name} · высадка, сектор ${sector}`,["planet",s.id]);
    }
    const tiles=globalThis.AstraBuildings??{floor:{asset:"floor_tile.png",solid:false}};
    function surfaceBlocked(sector,x,y){
      if(x<.08||x>.92||y<.1||y>.9)return true;
      if(x>.23&&x<.35&&y>.25&&y<.63)return true;
      return (state.planetBuild[sector]??[]).some(o=>tiles[o.kind]?.solid&&Math.hypot(x-o.x,y-o.y)<.039);
    }
    function surfaceAction(s,x,y,mode,options={}){
      require(s.position_mode==="parked"&&s.visited,"Сначала высадитесь");
      const v=s.visited;
      require(!v.pending,"Подтвердите или отмените переход");
      if(mode===true||mode==="build"||mode==="remove"){
        require(v.sector===v.pad||state.companyStorage,"В этом секторе нет права строительства");
        require(Math.hypot(x-v.x,y-v.y)<.18,"Подойдите ближе к клетке");
        if(mode==="remove"){
          const target=v.buildings.find(o=>Math.hypot(o.x-x,o.y-y)<.045);
          require(target,"На клетке нет постройки");
          require(target.owner===accountId,"Удалить можно только свою постройку");
          v.buildings.splice(v.buildings.indexOf(target),1);return;
        }
        require(!surfaceBlocked(v.sector,x,y)&&Math.hypot(x-v.x,y-v.y)>.025,"На этой поверхности строить нельзя");
        require(!v.buildings.some(o=>Math.hypot(o.x-x,o.y-y)<.049),"Клетка занята");
        require(v.buildings.length<256,"Лимит построек сектора");
        const kind=options.kind??"floor";
        require(tiles[kind],"Выберите постройку из каталога");
        v.buildings.push({x,y,kind,rotation:options.rotation??0,owner:accountId});return;
      }
      const steps=Math.max(1,Math.ceil(Math.hypot(x-v.x,y-v.y)*70));
      for(let i=1;i<=steps;i++){
        const a=i/steps;
        require(!surfaceBlocked(v.sector,v.x+(x-v.x)*a,v.y+(y-v.y)*a),"Путь перекрыт. Выберите точку в обход.");
      }
      v.x=x;v.y=y;
    }
    function surfaceTransition(s,action,sector){
      const v=s.visited;
      require(s.position_mode==="parked"&&v,"Пилот на корабле");
      if(action==="prepare"){
        require(sector===v.pad||sector===neighborSector,"В этот сектор нет безопасного прохода");
        require(sector!==v.sector,"Пилот уже в этом секторе");
        v.pending=sector;return;
      }
      if(action==="cancel"){v.pending=null;return;}
      require(v.pending!=null,"Сначала выберите переход");
      v.sector=v.pending;v.pending=null;v.x=.5;v.y=.5;
      v.buildings=state.planetBuild[v.sector]??=[];
    }
    function returnPlanet(s,recover=false){
      const v=s.visited;
      require(v&&s.position_mode==="parked","Открытого визита нет");
      require(recover||v.sector===v.pad&&Math.hypot(v.x-.5,v.y-.5)<=.15,"Вернитесь на посадочную площадку");
      require(!v.pending,"Завершите переход");
      s.position_mode="orbit";
      note(`${s.name} · пилот вернулся на корабль`,["ship",s.id]);
    }

    function advance(seconds) {
      for(let step=0;step<seconds;step++){
        state.seconds++;
        if(state.seconds>=state.nextTick){state.tick++;state.pulses+=state.settings.dateStep;state.nextTick=state.seconds+state.settings.tickSeconds;}
        if(state.seconds%18000===0)for(const key of Object.keys(state.quota))delete state.quota[key];
        for(const s of state.ships){
          const job=s.job;
          if(job&&job.until<=state.seconds){
            if(job.type==="route"){
              s.star=job.to;
              if(job.remaining?.length)nextJump(s,job.remaining);
              else {s.job=null;note(`${s.name} · прибыл в ${starName(s.star)}`,["system",s.star]);}
            }else if(job.type==="move"){
              s.object=job.target;s.position_mode=job.mode;s.job=null;
              note(`${s.name} · манёвр завершён`);
            }else if(job.type==="mine"){
              s.cargo[job.resource]=idAmount(s.cargo,job.resource)+job.qty;s.job=null;state.xp+=5;
              if(s.task?.kind==="mining"&&s.task.target===job.target)s.task.progress=(s.task.progress??0)+job.qty;
              note(`${s.name} · добыто ${resources.get(job.resource).name} ×${job.qty}`);
            }else if(job.type==="scan"){
              state.scanned[job.star]=idAmount(state.scanned,job.star)+1;
              if(state.scanned[job.star]>=job.total){
                state.known.add(job.star);s.job=null;state.xp+=10;
                if(!state.claims[job.star]){
                  state.claims[job.star]=accountId;
                  state.discoveries[job.star]=Object.fromEntries(["system",...data.sites[job.star].filter(site=>site.details).map(site=>site.id)].map(id=>[id,"available"]));
                }
                note(`${s.name} · исследование завершено`,["research",""]);
              }else job.until=state.seconds+specs(s).scan_seconds;
            }
          }
          taskStep(s);
        }
        for(const order of state.deliveries){
          if(order.owner===accountId&&order.status==="bot"&&state.seconds>=order.arrival){
            const cargo=state.personal[order.to]??={};cargo[order.resource]=idAmount(cargo,order.resource)+order.quantity;
            order.status="completed";note("Договор доставки выполнен",["delivery",""]);
          }
        }
        for(const booking of state.reservations){
          if(booking.status!=="reserved"||booking.until>state.seconds) continue;
          booking.status="expired";
          quoteOffer(booking.key,booking.resource).stock+=booking.qty;
          finance(booking.cost,"Истекла бронь. Возврат средств");
        }
      }
    }

    if(saved){
      Object.assign(state,structuredClone(saved),{known:new Set(saved.known),purchased:new Set(saved.purchased)});
    } else {
    if(scenario==="starter"){
      state.ships[0].fuel=24;
      state.ships[0].cargo={agni:6,iron:8};
      state.projects.push({name:"Посадочный сектор",sector:planet.geo.sectors.find(s=>s.land>.6)?.number??1,stage:"Общедоступная площадка",storage:{}});
    }
    if(scenario==="portal"&&frontier){state.ships[0].star=frontier.cores.edem[0];state.ships[0].position_mode="space";state.ships[0].object="";}
    if(scenario==="isolated"){
      const lonely=data.stars.find(s=>galaxyOf(s)==="edem"&&neighbors.get(s.id).length===0);
      if(lonely){state.ships[0].star=lonely.id;state.ships[0].object="";state.ships[0].position_mode="space";}
    }
    if(scenario==="funded")state.credits=1500000;
    if(scenario==="parallel"){
      route(state.ships[1],[nearPort]);
      const miner=state.ships[2];
      miner.position_mode="approach";miner.object=firstSite.id;
      const resource=firstSite.resources.find(id=>yieldFor(miner,firstSite,id)>0);
      if(resource) mine(miner,firstSite,resource);
      maneuver(state.ships[3],firstSite.id,"approach");
      state.ships[4].star=data.ports[2];state.ships[4].position_mode="space";state.ships[4].object="";
      research(state.ships[4]);
      state.ships[5].fuel=1;
      state.ships[5].position_mode="space";state.ships[5].object="";
      state.ships[5].modules.push({id:"scoop-C",installed:true});
      state.ships[6].star=planet.star;state.ships[6].object=planet.site;state.ships[6].position_mode="orbit";
      land(state.ships[6],state.projects[0].sector);
      state.ships[7].cargo={iron:specs(state.ships[7]).cargo-3};
      state.level=30;
      state.ships[5].name=state.ships[1].name;
      state.ships.splice(3,1);
    }
    if(scenario==="miner") {
      state.ships[1].position_mode="approach";
      state.ships[1].object=firstSite.id;
    }
    if(scenario==="scout"){
      state.ships[1].star=nearPort;
      state.ships[1].position_mode="space";
      state.ships[1].object="";
    }
    note("Пилот на связи");
    }
    if(shared){
      state.markets=shared.markets??=state.markets;
      state.names=shared.names??=state.names;
      state.claims=shared.claims??=state.claims;
      state.listings=shared.listings??=state.listings;
      state.dataOffers=shared.dataOffers??=state.dataOffers;
      state.planetBuild=shared.planetBuild??=state.planetBuild;
      state.deliveries=shared.deliveries??=[{id:"sample",owner:"other",from:portKey(home,"station"),to:portKey(nearPort,"station"),
        resource:"iron",quantity:3,reward:25,collateral:30,deadline:3600,status:"open"}];
      state.transferPayments=shared.transferPayments??={};
      state.portal=shared.portal??=state.portal;
      state.settings=shared.settings??=state.settings;
      if(scenario==="portal"&&!saved&&!state.portal.active)state.portal.contributed=999950;
      const parcels=state.transferPayments[accountId]??[];
      for(const parcel of parcels){
        if(parcel.amount)finance(parcel.amount,parcel.description);
        else{
          const stock=state.personal[parcel.to]??={};stock[parcel.resource]=idAmount(stock,parcel.resource)+parcel.quantity;
        }
      }
      delete state.transferPayments[accountId];
      state.quota=shared.quota??=state.quota;
    }
    for(const s of state.ships){
      if(s.visited)s.visited.buildings=state.planetBuild[s.visited.sector]??=s.visited.buildings;
    }
    localNames=state.names;
    function snapshot(){
      return structuredClone({...state,known:[...state.known],purchased:[...state.purchased]});
    }
    return {state,snapshot,ship,market,portalContribute,portalTravel,deliveryCreate,deliveryAction,isOwn,fleetLimit,upgrade,cancelMine,cancelRoute,rescueTarget,rescue,renameDiscovery,sellModule,quoteOffer,stock,specs,used,free,dock,busy,visible,quote,route,maneuver,quota,yieldFor,mine,research,pauseResearch,surveyedRegions,dataListing,refuel,scoop,trade,reserve,reservation,listing,
      transfer,transferBatch,fit,buyModule,buyHull,plan,taskStep,taskAction,land,surfaceAction,surfaceTransition,returnPlanet,advance,note,finance,require};
  }
  globalThis.AstraWorld={data, stars,resources,hulls,equipment,ports,portIndex,portKey,path,hullPrice,scenarios,demo,starName,objectName,neighborSector,frontier,galaxyOf,galaxyName};
})();
