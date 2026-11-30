"""Document registered contracts in the pinned Go checkout. No HTTP requests."""
import re
import sys
from pathlib import Path

root = Path(sys.argv[1]).resolve()
output = Path(sys.argv[2])
go_paths = sorted(path for path in (root / "internal").rglob("*.go") if not path.name.endswith("_test.go"))
go = {str(path.relative_to(root)): path.read_text() for path in go_paths}
route_files = ["internal/server/routes.go", "internal/webserver/server.go",
               "internal/planetserver/app.go", "internal/chatserver/server.go"]
sources = {
    "Auth": "account", "World": "worldstore", "Terminal": "terminal", "Workspaces": "workspaces",
    "Corporations": "corporations", "Commerce": "commerce", "Navigation": "navigation",
    "Administration": "administration", "Transfer": "planet/transfer", "Colonies": "colonies",
    "Discoveries": "discovery", "Knowledge": "knowledge", "Benchmark": "benchmark",
    "Notifications": "notifications", "Ideas": "ideas", "Logistics": "logistics", "Planner": "planner",
}
area = {
    "account": "Пилот и стаж", "workspaces": "Рабочие пространства", "worldstore": "Галактика и путь",
    "terminal": "Полет, трюм и операции", "navigation": "Навигация", "research": "Исследование",
    "commerce": "Рынок и квитанции", "discovery": "Имена открытий", "logistics": "Трюм и склады",
    "planner": "Планировщик", "corporations": "Корпорация", "colonies": "Колонии и площадки",
    "planet/transfer": "Планетарный визит", "planetserver": "Планетарная сцена", "chat": "Связь",
    "chatserver": "Связь", "ideas": "Идеи", "knowledge": "Руководство", "notifications": "Журнал пилота",
    "administration": "Управление", "benchmark": "Проверка нагрузок", "server": "Локальная инфраструктура",
    "webserver": "Статические файлы",
}
exact = {
    ("POST", "/api/register"): ("Имя свободно, вымышленные данные", "Регистрация → профиль", "Профиль и сессия; занятое имя отклонить"),
    ("POST", "/api/login"): ("Локальный профиль или тестовый пилот", "Вход → сводка", "Загрузить сохранение; неверный пароль отклонить"),
    ("POST", "/api/logout"): ("Активная сессия", "Шапка → выход", "Очистить сессию, сохранить флот"),
    ("GET", "/api/route"): ("Существующие системы; откуда и куда", "Маршрут → предварительная оценка", "Путь без изменения топлива; нет связи — отказ запуска"),
    ("GET", "/api/system"): ("Игрок; id", "Карта → система", "Звезда, станции и открытая часть объектов; карта, инспектор"),
    ("GET", "/api/galaxy"): ("Карта мира; правила видимости", "Навигация → карта", "Системы и рёбра; локальный экспорт Эдема"),
    ("POST", "/api/workspaces"): ("Владелец; 1–10 пространств, до 16 модулей", "Пространства → сохранить", "Привязки в сводке; последний элемент удалять нельзя"),
    ("POST", "/api/planet/handoff"): ("Свой корабль, орбита, площадка, отсутствие работы", "Карточка планеты → высадиться", "Корабль закреплён; визит и сводка"),
    ("POST", "/api/planet/return"): ("Открытый визит; у площадки", "Поверхность → вернуться", "Визит закрыт; корабль на орбите"),
    ("POST", "/api/planet/recover"): ("Восстановление визита; применимость серверной политики", "Поверхность → восстановить", "Снять локальное закрепление; упрощённый сценарий"),
    ("POST", "/api/profile/upgrade"): ("Опыт и кредиты по 100 × стаж", "Профиль → повысить стаж", "Баланс, опыт, стаж; отказ при недостатке"),
    ("POST", "/api/discovery/name"): ("Право владельца открытия; имя и объект", "Исследования → дать имя", "Карта, поиск и список; совпадение и повторный расход права отклонить"),
    ("POST", "/api/ideas"): ("Игрок; активная категория", "Каталог → Идеи → отправить", "Предложение на рассмотрении; при ошибке сохранить форму"),
    ("GET", "/api/logistics"): ("Игрок, корпоративный доступ", "Трюм и склады", "Остатки и журнал; отзыв права блокирует снятие"),
    ("POST", "/api/logistics"): ("Источник, назначение, запрос, остатки и вместимость", "Трюм → пакетный перенос", "Атомарная запись и история; повтор того же запроса не списывает груз"),
}
covered = set("""
client-contract state fleet workspaces ship/modules gameplay events system profile profile/upgrade companies market/global
planner galaxy route expedition workbench guide/catalog guide/articles/{id} discovery/name logistics
ideas ideas/categories notifications planet/handoff planet/visit planet/return planet/recover
planet/surface planet/state planet/projects planet/project estimate
""".split())
role_covered = set("admin/ideas admin/ideas/categories admin/chat/moderator admin/tick admin/resources admin/guide/articles admin/users admin/gameplay".split())

def source_location(handler, route_file):
    match = re.match(r"a\.(\w+)\.(\w+)", handler)
    if match:
        if match[1] not in sources:
            return route_file, ""
        package = sources[match[1]]
        candidates = [name for name in go if name.startswith(f"internal/{package}/")]
        symbol = match[2]
    else:
        match = re.search(r"\.(\w+)", handler)
        if not match:
            return route_file, ""
        symbol = match[1]
        candidates = [name for name in go if name.rsplit("/", 1)[0] == route_file.rsplit("/", 1)[0]]
    pattern = re.compile(r"^func\s+\([^\n]+\)\s+" + symbol + r"\(", re.M)
    for name in candidates:
        found = pattern.search(go[name])
        if found:
            end = go[name].find("\nfunc ", found.end())
            a = go[name].count("\n", 0, found.start()) + 1
            return f"{name}:{a}", go[name][found.start():end if end != -1 else None]
    return route_file, ""

def scope_for(path):
    if "/admin/" in path:
        return "Администратор", "По роли"
    if any(key in path for key in ("health", "status", "client-contract", "asset-map", "benchmark", "metrics")):
        return "Вызов клиента или проверка службы", "Внутренний"
    return "Владелец сессии и объекта по обработчику", "Пилот"

def mdRow(fields):
    return "| " + " | ".join(str(item).replace("|", "\\|").replace("\n", " ") for item in fields) + " |"

def section(title):
    return [f"## {title}", "", mdRow(["Контракт", "Код и вид", "Доступ / исходное состояние", "Вход и цель", "Изменение / проверка", "Покрытие"]),
            mdRow(["---"] * 6)]

header = [
    "# Матрица контрактов автономной версии",
    "",
    "Cosmic v0.31.10, `60f2fcd4846595210425b9a2d646e59bbeaab26c`. "
    "Регистрация маршрутов извлечена из исходников. Под «Локально» понимается соответствующий путь через интерфейс, "
    "а не вызов HTTP. «Частично» означает, что локальный путь покрывает подмножество условий и форм ответа. "
    "«Пробел» учитывает исходную ветку, но автономного эквивалента у неё нет. "
    "Сетевые статусы, точный список DTO и проверка по браузерным сценариям разобраны в VERIFY.md.",
    "",
]
primary = section("Пары метод и путь")
pairs = []
for file in route_files:
    for match in re.finditer(r'HandleFunc\("(GET|POST|PUT|DELETE|PATCH) ([^"]+)",\s*([^\n]+)', go[file]):
        method, path, handler = match.groups()
        if not path.startswith(("/api/", "/web/api/", "/cdn/api/", "/planet/", "/chat/")):
            continue
        pairs.append((file, method, path, handler))
assert sum(file == route_files[0] for file, *_ in pairs) == 88
for file, method, path, handler in pairs:
    source, block = source_location(handler, file)
    package = source.split("/")[1]
    query = list(dict.fromkeys(re.findall(r'(?:Query\(\)|\bq|\bquery)\.Get\("([^"]+)"\)', block)))
    allowed, mode = scope_for(path)
    entry = area.get(package, "Управление и поддержка")
    result = "Проверить доступ, допустимые параметры и отсутствие побочных изменений при отказе"
    if method == "GET":
        result = "Только чтение; проверить скрытые данные, пустой результат и недоступный объект"
    if query:
        result += ". Запрос "+", ".join(query)
    if (method,path) in exact:
        allowed,entry,result=exact[method,path]
    relative = path.removeprefix("/api/")
    coverage = "Локально" if (method,path) in exact else "Частично" if relative in covered|role_covered else "Пробел"
    if mode=="Внутренний" and coverage!="Локально":
        coverage = "Статическая среда" if relative in {"client-contract","health","server-status"} or package=="webserver" else "Пробел"
    primary.append(mdRow([f"`{method} {path}`", f"`{source}` · {mode}", allowed, entry, result, coverage]))

def action_rows(package, files, route, details, extras=(), historical=()):
    rows=[]
    seen=set()
    for file in files:
        name=f"internal/{package}/{file}"
        matches=[]
        for match in re.finditer(r'^\s*case\s+((?:"[^"]+"(?:\s*,\s*)?)+):',go[name],re.M):
            for word in re.findall(r'"([^"]+)"',match[1]):
                matches.append((word,go[name].count("\n",0,match.start())+1))
        matches.extend((word,1) for word in extras)
        for word,line in matches:
            if word in seen:
                continue
            seen.add(word)
            values=details.get(word)
            if values:
                access,result=values
                coverage="Локально"
            elif word in historical:
                access,result="Старый вызов/совместимость","Проверить отказ; использовать действующую команду"
                coverage="Исторический отказ"
            else:
                access,result="Права на объект, допустимое состояние","Ветка исходного обработчика; проверить успех и отказ по ограничениям"
                coverage="Пробел"
            kind="По роли" if word.startswith("admin_") or "/admin/" in route else "Пилот"
            rows.append(mdRow([f"`{route}` · `{word}`",f"`{name}:{line}` · {kind}",access,area[package],result,coverage]))
    return rows

nav={
    "route":("Корабль свободен; 1–20 точек и топливо","Маршрут: расход первого участка и резерв остальных"),
    "cancel_route":("Есть маршрут","Закончить текущий участок и снять оставшийся резерв"),
    "rescue":("Корабль свободен, есть порт в компоненте, 100 кр.","Бак не ниже 10, аварийный рейс 30 с"),
    "select_ship":("Свой корабль","Обновить сводку и доступные команды; проверить неизменность второго борта"),
    "rename_ship":("Свой корабль; допустимое имя","Флот и связанные окна показывают новое имя"),
    "note":("Видимая система","Сохранить заметку к системе и закладку"),
    "pause_research":("Своё исследование","Сохранить позицию и число открытых объектов"),
    "resume_research":("На борту в исходной системе","Продолжить без повторной оплаты"),
    "buy_ship":("Стыковка; стаж, лимит флота, склад верфи, средства","Списание средств, корпус в списке и уменьшение остатков"),
    "module_buy":("Стыковка и вместимость","Новый модуль в трюме; цена и объём"),
    "module_install":("Стыковка; совместимость и бюджет оснащения","Изменить эффект модуля и занятость"),
    "module_remove":("Стыковка и свободный объём с учётом нового трюма","Снять модуль или оставить состояние при переполнении"),
    "module_sell":("Модуль снят, корабль на станции","Изъять модуль и вернуть половину цены покупки"),
    "portal_contribute":("Корабль свободен, хватает денег, вклад не превышает остаток","Списать кредит и открыть Астерион при достижении 1 000 000 кр."),
    "portal_travel":("Открытая другая галактика, корабль у ядра","Мгновенный переход во входную систему; отказ вне ядра"),
    "module_scoop":("Добытчик топлива, открытый космос, прошли 10 с","Показать топливо и задержку"),
}
exc={
    "move":("Доступная цель в текущей системе, 1 топливо","Подлёт, орбита или стыковка; проверить 5 с и положение"),
    "scan":("Неизвестная система; свободен; 10 кр.","Поэтапное открытие и появление права у первого пилота"),
    "cancel_mine":("Есть активная добыча","Вернуть резерв и квоту текущего окна"),
    "mine":("Подлёт, изученная цель, совместимый ресурс, вместимость","Резерв квоты и трюма, затем груз и опыт на тике"),
    "refuel":("Водород в трюме, свободный бак","Водород −1, топливо до +5"),
    "buy":("Стыковка, неизменная цена, деньги и вместимость","Изменить трюм, запас рынка, казну и историю"),
    "sell":("Стыковка, груз в трюме, деньги у станции","Изменить запас рынка, баланс и историю"),
}
economy = {
    "store":("Стыковка и груз","Перенести в персональный склад; обе стороны согласованы"),
    "withdraw":("Стыковка и место в трюме","Перенести со склада или отклонить целиком"),
    "data_sell":("Стыковка, собственные исследования в регионе","Выставить предложение, не включать приобретённые данные"),
    "data_remove":("Своё предложение","Убрать предложение"),
    "data_buy":("Стыковка и есть новые системы","Списать деньги, отметить приобретённые сведения"),
    "order_sell":("Ресурс на персональном складе станции","Эскроу и предложение в рынке"),
    "order_buy":("Чужой ордер, допускается часть","Списать деньги, пополнить персональный склад станции"),
    "delivery_create":("Стыковка, товар на складе, остаток награды и обеспечение","Перенести груз и награду в договор, показать срок"),
    "delivery_accept":("Чужой открытый заказ, стыковка у отправителя, есть место и залог","Зарезервировать обеспечение, закрепить перевозчика и выдать груз"),
    "delivery_finish":("Тот же перевозчик и борт, порт назначения, срок и груз","Товар на складе заказчика, деньги и залог перевозчику"),
    "delivery_cancel":("Свой открытый заказ","Вернуть груз на исходный склад и вознаграждение"),
    "delivery_bot":("Свой открытый заказ, есть время до дедлайна","Подтвердить прибытие за 30 + 5 × длину пути"),
    "order_cancel":("Свой ордер","Вернуть некупленный остаток на склад"),
    "reserve":("Предложение станции и ожидаемая цена","Резерв на 72 часа, списание и уменьшение остатка"),
    "collect":("Стыковка в порту резерва; свободный трюм","Ресурс в трюме; чужой порт отклонён"),
    "cancel":("Своя незавершённая бронь","Полный возврат и восстановление запаса"),
}
corp={
    "join":("Нет членства, учебная корпорация","Членство и доступ к каналу"),
    "leave":("Участник; владелец сначала передаёт права","Снять права, склад и канал"),
    "create":("Нет членства, 1 000 000 кр.","Основание и списание"),
    "apply":("Нет членства и открытой заявки","Заявка на рассмотрении"),
    "invite":("Право приёма участников","Открытое приглашение; принять от лица адресата"),
    "request_accept":("Право приёма, пилот свободен","Заявка принята, права участника"),
    "invitation_accept":("Адресное приглашение","Членство и канал"),
    "request_reject":("Право приёма","Отказ, членство не меняется"),
    "request_cancel":("Своя заявка","Отозвать заявку"),
    "company_deposit":("Член, есть средства","Баланс пилота и казна"),
    "company_withdraw":("Владелец или право финансов","Казна, баланс и журнал; отказ обычному участнику"),
    "role_assign":("Владелец","Персональный набор прав в демо; немедленное обновление"),
    "company_transfer":("Владелец, выбран участник","Запрос подтверждения; права переносятся"),
    "company_dissolve":("Владелец","Закрыть и удалить членство в демо; согласование Chat не моделируется"),
    "flag_save":("Владелец","Локальный знак корпорации"),
    "company_store":("Член, стыковка","Корпоративный склад растёт за счёт трюма"),
    "company_cargo_withdraw":("Право склада, стыковка","Груз в трюм либо атомарный отказ"),
}
planet={
    "contribute":("Член, орбита, проект открыт","Железо из трюма в проект, новый остаток"),
    "withdraw":("Свой вклад; вместимость","Вернуть груз в трюм; откат суммы вклада"),
    "cancel":("Право проектов, строящийся проект","Запрос подтверждения; возвраты доступны"),
}
a = section("Ветки действия Cosmic")
a += action_rows("navigation",["commands.go"],"POST /api/workbench",nav)
a += action_rows("terminal",["expedition.go"],"POST /api/expedition",exc)
a += action_rows("commerce",["orders.go"],"POST /api/workbench",economy)
a += action_rows("commerce",["market.go"],"POST /api/market/global",economy,("reserve","collect","cancel"))
a += action_rows("corporations",["directory.go"],"POST /api/companies",corp)
a += action_rows("corporations",["commands.go"],"POST /api/workbench",corp)
a += action_rows("colonies",["planet_api.go"],"POST /api/planet/action",planet,historical=("land","leave"))
a += action_rows("planner",["planner.go"],"POST /api/planner",{
    x:("Свой корабль или действующая задача, сохранён контекст",y) for x,y in {
    "create":"Запись в очередь; одна активная фаза на корабль","pause":"Записать причину и остановить следующий шаг",
    "resume":"Продолжить ту же задачу после устранения причины","cancel":"История, обработанный груз не исчезает",
    "raise":"Поднять приоритет очереди","lower":"Понизить приоритет очереди","activate":"Поставить первой в очередь",
    }.items()},("create","raise","lower","activate","pause","resume","cancel"))
a += action_rows("notifications",["notifications.go"],"POST /api/notifications",{
    "seen":("Свой журнал","Прочитать и перейти к объекту"),"delete":("Своя запись","Удалить запись"),
})
a += action_rows("knowledge",["admin.go"],"POST /api/admin/guide/articles",{
    "save":("Администратор","Локальная публикация текста"),"hide":("Администратор","Статья исчезает из каталога"),
    "unhide":("Администратор","Статья вновь доступна"),
},("publish","unpublish"))
a += action_rows("administration",["admin_resources.go"],"POST /api/admin/resources",{
    "ship":("Администратор; доступный трюм","Проверить вместимость, подтвердить и проверить журнал"),
})
a += action_rows("benchmark",["benchmark.go"],"POST /api/admin/benchmark",{})
b = section("Браузерные ветки Planet и Chat")
b += action_rows("planetserver",["visits.go"],"Planet WS",{
    "build":("Визит; права, свободная поверхность и дальность","Установка и удаление здания; отказ чужому"),
    "move":("Визит; проходимость","Перемещение по локальному сектору"),
    "transition.confirm":("Открытое предложение перехода","Установить новый сектор и координаты"),
    "transition.cancel":("Открытое предложение перехода","Остаться в прежнем секторе"),
    "resync":("Открытый визит, сохранение этого профиля","Загрузить сектор и положение после перезагрузки"),
    "return.prepare":("Пилот рядом с площадкой","Обычный возврат, иначе показать причину запрета"),
})
b += action_rows("chat",["actions.go","private.go"],"Chat WS",{
    "message.send":("Доступ и нет временного ограничения","Одна запись на идентификатор операции; повтор при обрыве"),
    "message.delete":("Автор или модератор","Удалить видимое сообщение"),
    "favorite.copy":("Доступ к сообщению","Сохранить копию в избранное"),
    "favorite.move":("Своя папка и запись","Перенести избранное"),
    "favorite.delete":("Своя запись","Удалить избранное"),
    "folder.create":("Свой профиль","Создать папку"),
    "mute":("Модератор","Получатель временно не может писать"),
    "unmute":("Модератор","Восстановить право писать"),
    "private.create":("Пилот и доступный адресат","Создать закрытый диалог с ожидающим приглашением"),
    "private.decide":("Адресное приглашение","Принять и войти в разговор"),
    "private.invite":("Владелец разговора","Добавить приглашение, проверить адресата"),
},("private.create","private.decide"))
b += action_rows("chat",["queries.go"],"GET /chat/api/v1/{route}",{
    "bootstrap":("Сессия пилота","Доступные каналы для роли и места"),
    "favorites":("Своя запись","Избранные сообщения и папки"),
    "private.search":("Пилот в доступном разговоре","Найти сообщения разговора"),
    "roster":("Канал доступен","Список участников локального разговора"),
    "notifications":("Свои уведомления","Переход к упоминанию"),
})
q=section("Существенные варианты запросов")
for route,parameter,source,checks,coverage in [
    ("GET /api/route","from; to; совпадающие, несвязные и отсутствующие системы","internal/worldstore/repository.go","Изменение расхода и длительности только в оценке; маршрут не запускается","Локально"),
    ("GET /api/system","id; известная, неизвестная, закрытая и частично исследованная","internal/terminal/system.go","Открытые станции и объекты; координаты неизвестного объекта не выдаются","Частично"),
    ("GET /api/estimate","to; активный борт, известность и запас на обратный путь","internal/terminal/estimate.go","Пересчитать время и топливо; отдельная оценка обратного пути отсутствует","Частично"),
    ("GET /api/ship/modules","ship; star; station","internal/terminal/modules.go","Оснащение запрошенного борта и цены продавца; полное распределение запасов станций отсутствует","Частично"),
    ("GET /api/companies","scope; выборка по активной системе","internal/corporations/directory.go","Каталог и поиск; серверные области выборки отдельными режимами не представлены","Частично"),
    ("GET /api/ideas","scope: mine, all, community; page, category, search, sort","internal/ideas/ideas.go; internal/ideas/catalog.go","Публичность и личные идеи по роли; фильтры и пагинация не все перенесены","Частично"),
    ("GET /api/planner","view: active/history; пустой и неверный","internal/planner/planner.go","Работа отделена от истории в панели; некорректный view не приходит через форму","Локально"),
    ("GET /api/guide/catalog","lang; q; category; cursor","internal/knowledge/service.go","Поиск, категория и пустой ответ; локаль RU, пагинация и публикуемые медиаматериалы отсутствуют","Частично"),
    ("GET /api/guide/articles/{id}","опубликована, скрыта, не существует; lang, ETag","internal/knowledge/service.go","Переход из карточки; недоступная статья не показывается; кэш API не эмулируется","Частично"),
    ("GET /api/planet/surface","star; planet","internal/colonies/planet_projects.go","География Эдема; другой поверхности пока нет","Частично"),
    ("GET /api/planet/projects","surface","internal/colonies/planet_projects.go","Список проектов и переход к площадке той же планеты","Частично"),
    ("GET /api/planet/project","id; before; contributions_before","internal/colonies/planet_api.go","Проект и собственные вклады; раздельные курсоры API не воспроизведены","Частично"),
    ("POST /api/logistics","mode: direct/queue; ресурс/пакет; request","internal/logistics/logistics.go","Повтор сохраняет итог, изменённый пакет с тем же ключом конфликтует; очередь встроена в планировщик, не во все складские формы","Частично"),
    ("GET /planet/api/v1/scene","visit; epoch","internal/planetserver/scene_http.go","Локально сохраняется выбранный сектор; токены сцены и эпохи транспорта не используются","Частично"),
    ("GET /chat/api/v1/{route}","kind; target; before; search; id; history","internal/chatserver/server.go","Проверить доступ после смены места и поиск; серверная пагинация отсутствует","Частично"),
]:
    q.append(mdRow([f"`{route}` · {parameter}",f"`{source}`","Допустимый профиль и контекст","Соответствующая форма в разделе",checks,coverage]))
events=section("События от Planet и Chat")
for package,files,pattern,known in [
    ("planetserver",["visits.go","movement.go","stream.go"],r'\bsend\("([a-z][a-z.]+)",',
     {"welcome":"Продолжить сохранённый визит", "path.accepted":"Принято допустимое движение", "transition.offer":"Подтвердить или отменить переход",
      "transition.cancelled":"Сектор остаётся прежним", "transition.complete":"Сектор и положение обновлены",
      "build.result":"Постройка или понятный отказ рядом с действием","return.authorized":"Обычный возврат доступен у площадки","error":"Локальная ошибка, без кода сети"}),
    ("chat",["private.go","messages.go","maintenance.go","actions.go"],r'event\(ctx, tx, "([^"]+)"',
     {"channel.changed":"Новая запись или удаление в канале","membership.changed":"Доступ меняется при смене членства",
      "invite.changed":"Появляется адресное приглашение","private.changed":"Список разговоров обновляется","moderation.changed":"Отправка запрещена или восстановлена"}),
    ("chatserver",["server.go"],r'"type": "(hello|sync|ack|health)"',
     {"hello":"Список каналов из локального профиля","sync":"Загрузка сохранённой истории","ack":"Повтор подтверждения не дублирует сообщение"}),
]:
    seen=set()
    for f in files:
        name=f"internal/{package}/{f}"
        for m in re.finditer(pattern,go[name]):
            event=m[1]
            if event in seen:
                continue
            seen.add(event)
            line=go[name].count("\n",0,m.start())+1
            events.append(mdRow([f"`{event}`",f"`{name}:{line}` · Внутренний","Действующая сессия и контекст",area[package],known.get(event,"Сетевое событие вне локального потока"),"Частично" if event in known else "Пробел"]))
output.write_text("\n".join(header+primary+[""]+a+[""]+q+[""]+b+[""]+events+[""]),encoding="utf-8")
