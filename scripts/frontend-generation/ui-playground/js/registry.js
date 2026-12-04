(() => {
  "use strict";
  const variant = ([key,title])=>({key,title,label:key==="ORIGINAL"?"Original":"Variant "+key,origin:key==="ORIGINAL"?"existing":"experiment"});
  const entry=(id,title,renderer,variants,options={})=>({...options,id,title,renderer,variants:variants.map(v=>({...variant(v),id:id+"-"+v[0]}))});
  const tableStyles=[["ORIGINAL","Таблица из игры"],["A","Короткие строки"],["B","Числа и шкалы"],["C","Сортировка и выбор"],["D","Раскрытие и действия"]];
  const objectStyles=[["A","В одну строку"],["B","Изображение и характеристики"],["C","Подробное описание"]];
  const world=(id,title,kind)=>entry(id,title,"world",objectStyles,{kind});
  Lab.registry=[
    {name:"Таблицы",items:[
      entry("TABLE-001","Таблица добычи","table",tableStyles,{category:"Добыча",description:"Месторождения, ресурсы и доступная квота.",controls:["state","count","density"]}),
      entry("TABLE-002","История финансов","table",tableStyles,{category:"Финансы",description:"Операции, изменения и баланс в кредитах.",controls:["state","count","density"]}),
    ]},
    {name:"Действия",items:[
      entry("BUTTON-001","Кнопки","buttons",[["ORIGINAL","Кнопки MATRIX"],["A","Заливка действия"],["B","Акцент контуром"],["C","Группа без рамок"]],{controls:["state"]}),
      entry("CONTEXT-001","Контекстные меню","context",[["ORIGINAL","Меню терминала"],["A","Иконки"],["B","Группы действий"],["C","Вложенные пункты"],["D","Видимые ограничения"]]),
    ]},
    {name:"Ввод и выбор",items:[
      entry("FORM-001","Поля и фильтры","form",[["ORIGINAL","Станционная форма"],["A","Количество со степпером"],["B","Список с поиском"],["C","Фильтры и ползунок"]],{controls:["state"]}),
      entry("LIST-001","Списки объектов","list",[["A","Компактный выбор"],["B","Флот с иллюстрациями"],["C","Множественный выбор"],["D","Иерархия"]]),
    ]},
    {name:"Данные и прогресс",items:[
      entry("INFO-001","Характеристики и метки","information",[["A","Строки характеристик"],["B","Суммы и изменения"],["C","Оперативная сводка"]]),
      entry("PROGRESS-001","Индикаторы","indicators",[["A","Линейная шкала"],["B","Сегментированная шкала"],["C","Числовой индикатор"]],{controls:["state"]}),
      entry("ROUTE-001","Точки маршрута","route",[["A","Горизонтальный маршрут"],["B","Вертикальная последовательность"]]),
    ]},
    {name:"Графика и объекты",items:[
      entry("SVG-001","Галерея SVG","graphics",[["A","Отдельное изображение"],["B","Информационная панель"],["C","Список с изображениями"],["D","Изображение в таблице"]]),
      world("SHIP-INFO-001","Корабль","ship"),
      world("STAR-INFO-001","Звезда","star"),
      world("PLANET-INFO-001","Планета","planet"),
      world("SYSTEM-INFO-001","Звёздная система","system"),
      world("STATION-INFO-001","Станция","station"),
      world("DEPOSIT-INFO-001","Месторождение","deposit"),
      world("RESOURCE-INFO-001","Ресурс","resource"),
    ]},
    {name:"Панели и обратная связь",items:[
      entry("PANEL-001","Контейнеры","container",[["A","Панель со свёрткой"],["B","Внутренние вкладки"],["C","Диалоги"],["D","Плавающие панели"]]),
      entry("STATE-001","Системные состояния","states",[["A","Встроенная строка"],["B","Сообщение в панели"],["C","Всплывающее уведомление"]]),
    ]},
  ];
})();
