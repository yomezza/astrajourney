export const groups = [
  ["Полёт", [
    ["system","Карта системы","orbit"], ["galaxy","Галактика","galaxy"], ["ship","Корабль","ship"],
    ["cargo","Трюм","cargo"], ["stations","Станции","station"]
  ]],
  ["Операции", [
    ["mining","Добыча","pick"], ["tasks","Планировщик задач","clock"], ["logistics","Логистика","route"],
    ["market","Рынок","market"], ["finance","История финансов","wallet"]
  ]],
  ["Развитие", [
    ["research","Исследования","scan"], ["colonies","Колонии","planet"], ["corporations","Корпорации","flag"],
    ["portal","Портал Эдема","portal"]
  ]],
  ["Связь", [
    ["chat","Чат","chat"], ["ideas","Предложить идею","idea"], ["guide","Руководство пилота","book"]
  ]]
];

export const modules = Object.fromEntries([...groups.flatMap(([,items]) => items), 
  ["notifications","Уведомления","bell"], ["profile","Профиль игрока","user"], ["settings","Настройки","settings"],
  ["outfitting","Оснащение корабля","tool"], ["surface","Поверхность планеты","planet"], ["workspaces","Рабочие пространства","grid"]
].map(([key,title,icon])=>[key,{title,icon}]));

export const systems = [
  { id: "helios", name: "Гелиос", region:"Пояс Ориона", star:"Звезда класса G", x:43, y:48, risk:"Обжитая система", color:"amber", objects: [
    { id:"helios-star", name:"Гелиос", type:"Звезда класса G", asset:"object-star-g.svg", kind:"star", color:"amber", x:46, y:50, distance:0, description:"Жёлтая звезда, вокруг которой расположены обитаемые миры системы." },
    { id:"cinder", name:"Гелиос I", type:"Вулканическая планета", asset:"object-lava.svg", kind:"planet", color:"copper", x:31, y:57, distance:.4, description:"Горячий мир с открытыми месторождениями тяжёлых металлов.", resource:"copper", available:410 },
    { id:"siren", name:"Гелиос II", type:"Каменистая планета", asset:"object-rocky.svg", kind:"planet", color:"violet", x:58, y:29, distance:.9, description:"Сухая планета к северу от торгового коридора.", resource:"iron", available:360 },
    { id:"eos", name:"Эос IV", type:"Садовый мир", asset:"object-garden.svg", kind:"garden", color:"cyan", x:74, y:53, distance:2.4, description:"Мир с океанами и умеренным климатом. Подходит для разведки и основания колонии.", resource:"silicon", available:210 },
    { id:"belt", name:"Пояс Тау-7", type:"Астероидное поле", asset:"object-asteroids.svg", kind:"belt", color:"sand", x:21, y:30, distance:3.1, description:"Богатое железной рудой поле на краю системы.", resource:"iron", available:1240 },
    { id:"junction", name:"Орбитальная «Заря»", type:"Орбитальная станция", asset:"object-station.svg", kind:"station", color:"amber", x:67, y:76, distance:1.6, description:"Торговый порт Академии Эдема. Здесь доступны склад, рынок, верфь и заправка." },
    { id:"ice", name:"Ледяное поле Л-07", type:"Ледяные астероиды", asset:"object-ice-field.svg", kind:"belt", color:"cyan", x:88, y:25, distance:4.7, description:"Ледяные астероиды на внешней орбите.", resource:"water", available:896 },
    { id:"kron", name:"Крон", type:"Газовый гигант", asset:"object-gas.svg", kind:"planet", color:"sand", x:88, y:74, distance:6.2, description:"Газовый гигант с заметной системой колец." }
  ]},
  { id:"vega", name:"Вега", region:"Северная дуга", star:"Белая звезда", x:64, y:25, risk:"Изучаемая система", color:"cyan", objects: [
    { id:"vega-star",name:"Вега",type:"Звезда",asset:"object-star-g.svg",kind:"star",color:"cyan",x:46,y:50,distance:0,description:"Яркая звезда Северной дуги." },
    { id:"vega-port",name:"Порт «Северный»",type:"Орбитальная станция",asset:"object-station.svg",kind:"station",color:"amber",x:73,y:57,distance:2.1,description:"Промежуточный порт на пути между системами." },
    { id:"vega-ice",name:"Вега III",type:"Ледяная планета",asset:"object-icy.svg",kind:"planet",color:"cyan",x:25,y:28,distance:4.1,description:"Холодная планета с залежами водяного льда.",resource:"water",available:1140 }
  ]},
  { id:"altair", name:"Альтаир", region:"Пояс Ориона", star:"Жёлтая звезда", x:30, y:71, risk:"Разведано частично", color:"sand", objects: [
    { id:"altair-star", name:"Альтаир",type:"Звезда",asset:"object-star-g.svg",kind:"star",color:"amber",x:46,y:50,distance:0,description:"Звезда южной части Пояса Ориона." },
    { id:"altair-belt", name:"Поле Альтаира",type:"Астероидное поле",asset:"object-asteroids.svg",kind:"belt",color:"sand",x:71,y:38,distance:3.2,description:"Медные залежи вдали от основных торговых линий.",resource:"copper",available:630 }
  ]},
  { id:"nox", name:"Нокс", region:"Центр Эдема", star:"Сверхмассивная чёрная дыра", x:78, y:63, risk:"Центр галактики", color:"violet", objects: [
    { id:"nox-hole",name:"Нокс",type:"Чёрная дыра",asset:"object-black-hole.svg",kind:"star",color:"violet",x:46,y:50,distance:0,description:"Возле центральной чёрной дыры расположен Портал Эдема." },
    { id:"eden-port",name:"Станция «Эдем»",type:"Орбитальная станция",asset:"object-station.svg",kind:"station",color:"amber",x:70,y:32,distance:2.8,description:"Станция проекта межгалактического перехода." }
  ]}
];

export const resources = {
  iron: {name:"Железная руда",type:"Руды",price:18,stock:450,icon:"gem",tone:"amber"},
  water: {name:"Водяной лёд",type:"Лёд и газы",price:11,stock:560,icon:"snow",tone:"cyan"},
  copper: {name:"Медная руда",type:"Руды",price:27,stock:190,icon:"gem",tone:"amber"},
  silicon: {name:"Кремний",type:"Минералы",price:21,stock:240,icon:"gem",tone:"violet"},
  fuel: {name:"Топливные ячейки",type:"Топливо",price:14,stock:600,icon:"bolt",tone:"green"}
};

export const ships = {
  atlas:{name:"Atlas",role:"Транспортник",asset:"atlas.svg",capacity:240,fuel:100,modules:5,price:14800},
  hermes:{name:"Hermes",role:"Курьер",asset:"hermes.svg",capacity:110,fuel:120,modules:3,price:9600},
  argus:{name:"Argus",role:"Разведчик",asset:"argus.svg",capacity:160,fuel:150,modules:6,price:17500}
};

export const equipment = {
  scanner:{name:"Сканер «Луч»",slot:"Сканер",bonus:"−15% времени сканирования",price:1400,size:2},
  drill:{name:"Бур «Гранит»",slot:"Добытчик",bonus:"+20 ед. за цикл добычи",price:2100,size:2},
  drive:{name:"Ускоритель «Ион»",slot:"Ускоритель перехода",bonus:"−12% времени гиперперехода",price:3400,size:3},
  hold:{name:"Грузовой блок",slot:"Трюм",bonus:"+60 ед. вместимости",price:1450,size:1},
  scoop:{name:"Топливозаборник",slot:"Топливозаборник",bonus:"+8 ед. топлива за цикл",price:1620,size:2}
};

export const marketTabs = [["local","Локальный"],["global","Глобальный"],["orders","Предложения игроков"],["data","Разведданные"],["delivery","Перевозки"],["shipyards","Верфи"],["modules","Модули корабля"]];
export const marketOrders = [
  {id:"orion",seller:"Orion Logistics",resource:"copper",quantity:25,price:24},
  {id:"vesper",seller:"Vesper",resource:"water",quantity:40,price:10},
  {id:"sol",seller:"Sol Industrial",resource:"silicon",quantity:16,price:19}
];
export const deliveries = [
  {id:"north",name:"Снабжение Северного порта",route:"«Заря» → «Северный»",reward:460,resource:"water",quantity:12},
  {id:"eden",name:"Груз для проекта Эдем",route:"«Заря» → «Эдем»",reward:780,resource:"iron",quantity:20}
];

export const corporations = [
  {id:"academy",name:"Академия Эдема",tag:"EDEN",type:"Основатель",members:36,region:"Пояс Ориона",asset:"station",description:"Академия сопровождает начинающих пилотов и управляет портом «Заря»."},
  {id:"orion",name:"Orion Logistics",tag:"ORL",type:"Корпорация игроков",members:14,region:"Северная дуга",asset:"route",description:"Перевозки, снабжение станций и совместные маршруты."},
  {id:"sol",name:"Sol Industrial",tag:"SOL",type:"Корпорация игроков",members:22,region:"Пояс Ориона",asset:"pick",description:"Добыча и переработка руды в системах Гелиос и Альтаир."}
];

export const channels = [["global","Глобальный"],["planet","Планета"],["sector","Сектор"],["corporation","Корпорация"],["private","Личные"],["favorites","Избранное"]];

export const knowledge = [
  {id:"flights",category:"Полёт",title:"Маршруты и топливо",body:"Выберите доступный объект на карте и постройте маршрут. Топливо списывается при старте. Заправиться можно на станции или из топливных ячеек в трюме.",page:"system"},
  {id:"mining",category:"Ресурсы",title:"Цикл добычи",body:"Месторождения отображают доступный запас. Свободное место в трюме ограничивает объём добычи. Ресурсы можно перевезти на склад или продать в порту.",page:"mining"},
  {id:"scan",category:"Разведка",title:"Исследование системы",body:"Сканирование открывает сведения об объектах. Результаты остаются в архиве, а дополнительные пакеты разведданных доступны на рынке.",page:"research"},
  {id:"load",category:"Флот",title:"Оснащение корабля",body:"Добытчик, сканер, трюм и силовые модули меняют возможности корабля. Устанавливать их и снимать можно в порту.",page:"outfitting"},
  {id:"colony",category:"Колонии",title:"Планета и участок",body:"Выберите сектор, внесите вклад в проект и подготовьте посадочную площадку. На поверхности можно осмотреть местность и месторождения.",page:"colonies"},
  {id:"port",category:"Космические объекты",title:"Орбитальные станции",body:"Станции объединяют местный рынок, склады, верфи и заправку. Услуги доступны после стыковки.",page:"stations"},
  {id:"gate",category:"Космические объекты",title:"Портал Эдема",body:"Совместные взносы открывают межгалактический переход. Воспользоваться им можно в районе центральной чёрной дыры.",page:"portal"}
];

export const colonySectors = [
  {id:"delta",name:"Дельта Эос",biome:"Равнина",water:"42%",ore:"Кремний",x:63,y:51,goal:2200},
  {id:"shelf",name:"Северный шельф",biome:"Побережье",water:"63%",ore:"Водяной лёд",x:44,y:28,goal:2800},
  {id:"ridge",name:"Каменная гряда",biome:"Нагорье",water:"19%",ore:"Железная руда",x:76,y:37,goal:2500}
];

export const initial = {
  name:"Aurora", active:"atlas", fleet:{atlas:{fuel:78,location:"junction",system:"helios",cargo:{iron:48,water:24,fuel:12},modules:["scanner"]}},
  equipment:["drill"], balance:18620, warehouses:{personal:{iron:160,copper:27},company:{water:92,silicon:48}},
  remaining:{}, travel:null, mining:null, pin:[],
  tasks:[
    {id:"survey",name:"Разведать Эос IV",type:"Исследование",ship:"atlas",status:"running",target:"Эос IV",reward:0},
    {id:"water",name:"Доставить лёд на «Зарю»",type:"Перевозка",ship:"atlas",status:"queued",target:"Орбитальная «Заря»",reward:240,resource:"water",quantity:12},
    {id:"ore",name:"Собрать руду в поясе Тау-7",type:"Добыча",ship:"atlas",status:"queued",target:"Пояс Тау-7",reward:0}
  ],
  finance:[
    {date:"04 дек. 18:42", name:"Продажа железной руды", amount:3240, balance:18620},
    {date:"04 дек. 16:15", name:"Оплата стыковки", amount:-240, balance:15380},
    {date:"03 дек. 21:06", name:"Награда за контракт", amount:1400, balance:15620},
    {date:"03 дек. 17:20", name:"Покупка топлива", amount:-680, balance:14220}
  ],
  studied:[{system:"helios",source:"Личное исследование",status:"В процессе"}], selectedSector:"delta", projects:{delta:{paid:650,status:"Финансирование"}}, landed:false,
  company:"academy", applications:[], ownCorporations:[], portal:7600, galaxy:"Эдем", stationNotes:{}, readGuide:[],
  messages:[
    {id:"m1",channel:"global",author:"Vesper",time:"18:29",text:"В поясе Тау-7 ещё осталась руда, если кто ищет месторождение."},
    {id:"m2",channel:"global",author:"Lyra",time:"18:33",text:"Ищу попутный груз до Северного порта. Стартую от «Зари»."},
    {id:"m3",channel:"corporation",author:"Диспетчер «Зари»",time:"18:37",text:"Курсантам Академии открыт личный склад на станции."},
    {id:"m4",channel:"planet",author:"Vesper",time:"18:39",text:"Разведка Дельты показала залежи кремния возле берега."}
  ],
  notices:[
    {id:"n1",name:"Корабль прибыл",text:"Atlas состыкован с «Зарёй».",time:"18:41",page:"stations",read:false,icon:"ship"},
    {id:"n2",name:"Разведка сектора",text:"Доступен отчёт по внешней орбите Эос IV.",time:"18:35",page:"research",read:false,icon:"scan"},
    {id:"n3",name:"Выплата за контракт",text:"На счёт поступило 1 400 CR.",time:"17:50",page:"finance",read:true,icon:"wallet"}
  ],
  ideas:[
    {id:"i1",name:"Сохранённые маршруты",text:"Добавить избранные маршруты между станциями.",category:"Навигация",author:"Lyra",status:"Одобрено"},
    {id:"i2",name:"Сводка грузов на станции",text:"Показывать суммарные запасы по своим кораблям и складам.",category:"Логистика",author:"Vesper",status:"На рассмотрении"}
  ],
  orders:[], deliveries:[], stock:{}, favorites:[], workspaces:[{name:"Вылет",page:"system"},{name:"Снабжение",page:"logistics"}],
  settings:{labels:true,compact:false,motion:false}, position:{x:50,y:59}
};
