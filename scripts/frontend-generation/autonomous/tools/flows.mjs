import assert from "node:assert/strict";

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||"playwright");
const origin=process.env.PREVIEW_ORIGIN||"http://127.0.0.1:8769";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium"});
const root=origin+"/index.html";
const allErrors=[],allRequests=[];
async function exercise(name,test){
  const page=await browser.newPage({viewport:{width:1440,height:940}});
  page.setDefaultTimeout(6000);
  page.on("pageerror",e=>allErrors.push(name+" · "+e.message));
  page.on("request",r=>{if(!r.url().startsWith(origin+"/"))allRequests.push(r.url());});
  await page.goto(root);
  const choose=(type,id="")=>page.locator(`button[data-action="open"][data-type="${type}"][data-id="${id}"]:visible`).first();
  const act=(type,scope=page)=>scope.locator(`button[data-action="${type}"]:visible`).first();
  const panel=ref=>page.locator(`article[data-ref="${ref}"]:visible`);
  const button=(name,scope=page)=>scope.getByRole("button",{name,exact:typeof name==="string"}).first();
  const form=(run,scope=page)=>scope.locator(`form[data-run="${run}"]:visible`).first();
  async function login(id){
    await page.locator(`button[data-action="test-login"][data-id="${id}"]`).click();
    await page.locator("[data-balance]").waitFor();
  }
  const logout=()=>act("logout").click();
  const confirm=async()=>{await button("Подтвердить",page.locator("dialog")).click();await page.locator("dialog").waitFor({state:"detached"});};
  const time=()=>button("+10 с").click();
  const balance=async()=>Number((await page.locator("[data-balance]").innerText()).replace(/[^0-9]/g,""));
  const get=()=>page.evaluate(()=>{
    const data=JSON.parse(localStorage.getItem("astra.autonomous.1"));
    return {shared:data.shared,...data.saves[data.session.id]};
  });
  async function scenario(key){
    await act("open",page.locator(".simulation-rate")).click();
    await form("scenario").locator("select").selectOption(key);
    await button("Подготовить",form("scenario")).click();
    await confirm();
  }
  async function fly(to){
    await choose("route",String((await get()).ui.shipId)).click();
    const here=panel("route:"+(await get()).ui.shipId);
    await here.locator(`button[data-action="focus-system"][data-id="${to}"]`).click();
    await act("add-point",here).click();
    await button("Запустить перелёт",here).click();
  }
  async function orbit(){
    await page.locator('.galaxy-context button[data-action="focus-system"][data-id="1"]').click();
    await choose("site","1/planet-3").click();
    await button("На орбиту",panel("site:1/planet-3")).click();
    await time();
  }
  async function openTool(type){
    await choose("catalog").click();
    await panel("catalog:").locator(`button[data-type="${type}"]`).first().click();
  }
  try{
    await test({page,choose,act,panel,button,form,login,logout,confirm,time,balance,get,fly,scenario,orbit,openTool});
    console.log("ПРОЙДЕН · "+name);
  }catch(e){
    await page.screenshot({path:`/tmp/astra-flow-${name[0]}.png`,fullPage:true});
    throw e;
  }finally{await page.close();}
}

try{
  await exercise("1. Вылет и право на имя",async({page,choose,act,panel,button,form,login,confirm,time,get,fly})=>{
    await login(51);
    await fly(5);
    await page.reload();
    assert.equal((await get()).state.ships[0].job.to,5);
    await time();
    assert.equal((await get()).state.ships[0].star,5);
    await choose("research").click();
    await button("Начать сканирование",panel("research:")).click();
    assert.equal((await get()).state.known.includes(5),false);
    await time();await time();
    assert.equal((await get()).state.known.includes(5),true);
    const naming=panel("research:").locator('form[data-id="system"]');
    await naming.locator('input[name="name"]').fill("Маяк Зари");
    await button("Дать имя",naming).click();await confirm();
    await page.reload();
    await panel("research:").getByText("Имя уже присвоено").waitFor();
    assert.equal((await get()).shared.names["5/system"],"Маяк Зари");
    assert.equal((await get()).state.discoveries[5].system,"used");
  });

  await exercise("2. Добыча, квота и продажа",async({choose,panel,button,form,login,confirm,time,balance,get})=>{
    await login(51);
    await choose("system","1").click();
    await choose("site","1/asteroids").click();
    const site=panel("site:1/asteroids");
    await button("Сблизиться",site).click();await time();
    const mine=site.locator('button[data-action="mine"]:enabled').first(),resource=await mine.getAttribute("data-resource");
    const before=(await get()).state.ships[0].cargo[resource]??0;
    await mine.click();
    const reserved=await get(),amount=reserved.state.ships[0].job.qty;
    assert.equal(reserved.shared.quota["1/101/*"],amount);
    await time();
    assert.equal((await get()).state.ships[0].cargo[resource],before+amount);
    await button("Назад к системе",site).click();
    await choose("station","1/station").click();
    await button("Пристыковаться",panel("station:1/station")).click();await time();
    await choose("market","1/station").click();
    const market=panel("market:1/station");
    const sell=market.locator(`form[data-resource="${resource}"]`);
    if(await sell.count()){
      const credits=await balance();
      await button("Продать",sell).click();await confirm();
      assert.ok(await balance()>credits);
      assert.match((await get()).state.ledger[0].description,/Продажа/);
      assert.equal((await get()).state.ships[0].cargo[resource],before+amount-1);
    }else throw Error("У стартового рынка нет ресурса для проверки продажи");
  });

  await exercise("3. Цена, бронь и склад",async({page,choose,act,panel,button,form,login,confirm,time,balance,get,fly})=>{
    await login(51);
    await choose("testing").click();await act("fixture-price").click();
    await choose("market","1/station").click();
    let water=panel("market:1/station").locator('form[data-resource="water"]');
    await water.locator('[name="qty"]').fill("2");
    await button("Купить",water).click();await confirm();
    await page.getByRole("status").getByText(/Цена изменилась/).waitFor();
    assert.equal(await balance(),1000);
    assert.equal(await water.locator('[name="qty"]').inputValue(),"2");
    await button("Купить",water).click();await confirm();
    assert.equal(await balance(),974);
    const market=panel("market:1/station");
    await form("choose-port",market).locator("select").selectOption("5/station");
    await button("Открыть",form("choose-port",market)).click();
    water=panel("market:5/station").locator('form[data-resource="water"]');
    await button("Резерв",water).click();await confirm();
    assert.equal(await act("reservation",panel("market:5/station")).isDisabled(),true);
    await panel("market:5/station").locator('button[data-intent="cancel"]').click();
    assert.equal(await balance(),974);
    await button("Резерв",water).click();await confirm();await fly(5);await time();
    await button("Карта системы",panel("system:5")).click();
    await choose("station","5/station").click();
    await button("Пристыковаться",panel("station:5/station")).click();await time();
    await choose("market","5/station").click();
    await panel("market:5/station").locator('button[data-intent="collect"]').click();
    assert.equal((await get()).state.ships[0].cargo.water,3);
    await choose("cargo","41").click();
    const batch=form("transfer-batch",panel("cargo:41"));
    await batch.locator('[name="item-water"]').fill("2");
    await batch.locator('[name="item-iron"]').fill("1");
    await button("Переместить всё",batch).click();
    const state=(await get()).state;
    assert.equal(state.personal["5/station"].water,2);
    assert.equal(state.personal["5/station"].iron,1);
    assert.equal(state.ships[0].cargo.water,1);
    assert.equal(state.logistics.length,1);
  });

  await exercise("4. Несколько кораблей и восстановление задания",async({page,choose,act,panel,button,form,login,time,get})=>{
    await login(52);
    await choose("ship","41").click();
    await button("Оснащение",panel("ship:41")).click();
    await panel("ship:41").locator('button[data-action="fit"][data-index="3"]').click();
    assert.equal((await get()).state.ships.find(s=>s.id===41).modules[3].installed,true);
    await page.locator('.fleet-list button[data-id="46"]').click();
    await choose("tasks","46").click();
    await button("Поставить перевозку в очередь",form("plan-haul")).click();
    await time();
    assert.match((await get()).state.ships.find(s=>s.id===46).task.reason,/топлива/);
    await choose("ship","46").click();
    await button("Заправить из трюма",panel("ship:46")).click();
    await choose("tasks","46").click();
    await button("Продолжить",panel("tasks:46")).click();
    await choose("spaces").click();
    await form("pin").locator('select[name="type"]').selectOption("cargo");
    await form("pin").locator('[name="ship"]').selectOption("46");
    await button("Закрепить",form("pin")).click();
    await page.locator('.fleet-list button[data-id="41"]').click();
    await page.reload();
    const current=await get();
    assert.equal(current.ui.shipId,41);
    assert.equal(current.state.ships.find(s=>s.id===46).task.status,"running");
    assert.equal(current.ui.spaces.items[0].modules[0].shipId,46);
  });

  await exercise("5. Корпорация и вклад в колонию",async({page,choose,act,panel,button,form,login,logout,time,get,orbit})=>{
    await login(51);await choose("company").click();
    await panel("company:").locator('button[data-action="company-apply"][data-id="founders"]').click();
    await logout();await login(54);await choose("company").click();
    await panel("company:").locator('button[data-intent="accept"]').click();
    await form("company-rights").locator('[name="pilot"]').selectOption("51");
    await form("company-rights").locator('[name="projects"]').check();
    await button("Заменить права",form("company-rights")).click();
    await logout();await login(51);await orbit();await choose("company").click();await choose("colonies").click();
    const contribute=form("colony-contribute");
    await contribute.locator('[name="qty"]').fill("2");
    await button("Внести железо из трюма",contribute).click();
    const rest=(await get()).state.ships[0].cargo.iron;
    assert.equal(rest,6);
    await clickMatch(page,/Отозвать вклад/);
    assert.equal((await get()).state.ships[0].cargo.iron,8);
    await logout();await login(54);await choose("company").click();
    await form("company-rights").locator('[name="pilot"]').selectOption("51");
    await button("Заменить права",form("company-rights")).click();
    await logout();await login(51);await choose("company").click();await choose("colonies").click();
    assert.equal(await button("Создать проект",panel("colonies:")).count(),0);
  });

  await exercise("6. Визит, строительство и возврат",async({page,choose,panel,button,login,confirm,get,orbit})=>{
    await login(51);await orbit();
    await button("Высадиться",panel("site:1/planet-3")).click();await confirm();
    const surface=panel("planet:41"),canvas=surface.getByLabel("Поверхность",{exact:true});
    const spot=async(x,y)=>{const {width,height}=await canvas.boundingBox();await canvas.click({position:{x:x*width,y:y*height}});};
    await button("Строить",surface).click();
    await spot(.56,.5);
    assert.equal((await get()).state.ships[0].visited.buildings.length,1);
    await button("Удалить свою постройку",surface).click();await spot(.56,.5);
    assert.equal((await get()).state.ships[0].visited.buildings.length,0);
    await clickMatch(page,/К сектору/);
    await button("Остаться",surface).click();
    await clickMatch(page,/К сектору/);await button("Подтвердить переход",surface).click();
    await page.reload();
    await surface.waitFor();
    assert.equal(await button("Вернуться на корабль",surface).isDisabled(),true);
    await button("Строить",surface).click();await spot(.56,.5);
    await page.getByRole("status").getByText(/нет права строительства/).waitFor();
    await clickMatch(page,/К сектору/);await button("Подтвердить переход",surface).click();
    await button("Вернуться на корабль",surface).click();
    assert.equal((await get()).state.ships[0].position_mode,"orbit");
  });

  await exercise("7. Повтор сообщения и уведомление",async({page,choose,act,panel,button,form,login,get,openTool})=>{
    await login(51);
    await choose("testing").click();await act("fixture-chat").click();
    await openTool("comms");
    const send=form("chat-send");
    await send.locator("textarea").fill("Проверяю связь");
    await button("Отправить",send).click();
    await button("Восстановить",panel("comms:")).click();
    await button("Повторить отправку",panel("comms:")).click();
    assert.equal((await get()).shared.social.chats.global.filter(m=>m.body==="Проверяю связь").length,1);
    await button("Событие: упоминание",panel("comms:")).click();
    await choose("global").click();await clickMatch(page,/Вас упомянули в чате/);
    await panel("comms:global").getByText(/@Эхо/).waitFor();
    await choose("company").click();await button("Вступить",panel("company:")).click();
    await openTool("comms");await form("chat-channel").locator("select").selectOption("company/academy");
    await button("Открыть",form("chat-channel")).click();
    await choose("company").click();await button("Покинуть",panel("company:")).click();
    await openTool("comms");
    await panel("comms:").getByText(/Доступ к каналу изменился/).waitFor();
  });

  await exercise("8. Роли, истёкшая сессия и узкие экраны",async({page,choose,act,panel,button,form,login,logout,confirm,get})=>{
    await login(51);
    assert.equal(await choose("admin").count(),0);
    await choose("testing").click();await act("expire-session").click();
    await page.getByRole("button",{name:/Эхо.*Новичок/}).waitFor();await login(51);await logout();
    await login(54);assert.equal(await choose("admin").count(),0);await logout();
    await login(56);await choose("admin").click();
    const stock=form("admin-stock");
    await stock.locator('select[name="resource"]').selectOption("iron");
    await stock.locator('[name="qty"]').fill("2");
    const iron=(await get()).state.ships[0].cargo.iron;
    await button("Пополнить трюм",stock).click();
    await page.keyboard.press("Escape");
    await page.locator("dialog").waitFor({state:"detached"});
    assert.equal((await get()).state.ships[0].cargo.iron,iron);
    await button("Пополнить трюм",stock).click();await confirm();
    assert.equal((await get()).state.ships[0].cargo.iron,iron+2);
    assert.ok((await get()).shared.social.journal.length);
    for(const width of [880,390]){
      await page.setViewportSize({width,height:844});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
  });

  await exercise("9. Портал и недоступный маршрут",async({choose,panel,button,form,login,scenario,get,fly})=>{
    await login(51);await scenario("portal");await choose("portal").click();
    assert.equal(await button("Перейти · Астерион",panel("portal:")).isDisabled(),true);
    await button("Внести кредиты",form("portal-contribute")).click();
    assert.equal((await get()).shared.portal.active,true);
    await button("Перейти · Астерион",panel("portal:")).click();
    assert.equal((await get()).state.ships[0].star,3001);
    await choose("route","41").click();
    const route=panel("route:41");
    await route.locator('button[data-action="focus-system"][data-id="1"]').click();
    await button(/Добавить ED-0001/,route).click();
    await route.getByText(/Нет допустимого маршрута/).waitFor();
    assert.equal(await button("Запустить перелёт",route).isDisabled(),true);
    await choose("portal").click();await button("Перейти · Эдем",panel("portal:")).click();
    assert.equal((await get()).state.ships[0].star,2886);
  });

  await exercise("10. Регистрация и локальный повтор входа",async({page,button,form,logout,act})=>{
    const account=form("account");
    await account.locator('[name="name"]').fill("Альтаир");
    await account.locator('[name="password"]').fill("test-offline-42");
    await button("Зарегистрироваться",account).click();
    await act("logout").waitFor();
    await logout();
    await account.locator('[name="name"]').fill("Альтаир");
    await account.locator('[name="password"]').fill("invalid-password");
    await button("Войти",account).click();
    await page.getByRole("status").getByText(/Проверьте имя/).waitFor();
    await account.locator('[name="password"]').fill("test-offline-42");
    await button("Войти",account).click();
    await page.getByRole("heading",{name:/Альтаир.*бортовой обзор/}).waitFor();
  });

  assert.deepEqual(allErrors,[]);
  assert.deepEqual(allRequests,[]);
}finally{await browser.close();}

async function clickMatch(page,pattern){await page.getByRole("button",{name:pattern}).first().click();}
