import assert from "node:assert/strict";
import { test } from "node:test";
import { game } from "./harness.mjs";

test("the pilot dashboard displays only the active ship and requests no workspace data", async t => {
  const g = await game(t, { signedIn: true });
  const { page, data } = g;
  await g.ready();
  const summary = page.locator("#pilot-ship-summary");
  await summary.getByText(data.expedition.ship.name, { exact: true }).waitFor();
  assert.equal(await page.locator("#pilot-ship-name").textContent(), data.expedition.ship.name);
  assert.equal(await summary.getByText(data.fleet.ships[1].name, { exact: true }).count(), 0);
  assert.equal(await summary.locator("meter").count(), 2);
  assert.equal(await page.locator("#studio").count(), 0);
  assert.equal(g.requests.some(req => req.path === "workspaces"), false);
});

test("Pilot search opens localized sections and keeps administration private", async t => {
  const g = await game(t, {signedIn:true});
  const {page} = g;
  await g.ready();
  const catalog = page.locator(".matrix-launcher");
  await page.keyboard.press("Control+k");
  const search = catalog.getByRole("searchbox");
  await search.fill("Панель администратора");
  assert.equal(await catalog.getByText("Нет совпадений").isVisible(),true);
  await search.fill("Рынок");
  await search.press("Enter");
  await page.locator("#pilot-outlet > #window-market[open]").waitFor();
  await page.keyboard.press("Control+k");
  await search.fill("Рынок");
  assert.equal(await catalog.getByRole("button",{name:"Рынок",exact:true}).count(),1);
  await search.press("ArrowDown");
  const result = catalog.getByRole("button",{name:"Рынок",exact:true});
  assert.ok(await result.evaluate(el => el === document.activeElement));
  await result.press("ArrowUp");
  assert.ok(await search.evaluate(el => el === document.activeElement));
  await page.keyboard.press("Escape");
  assert.equal(await catalog.isVisible(),false);
});

test("Narrow layouts keep full game controls and the profile reachable for administrators", async t => {
  const g = await game(t,{signedIn:true,role:"admin"});
  g.data.logistics = {personal:[],corporate:[],built:[],history:[]};
  g.data["admin/services"] = {services:[]};
  const {page} = g;
  await g.ready();
  await page.setViewportSize({width:320,height:780});
  const profile = page.locator("#profile-menu").getByLabel("Профиль игрока",{exact:true});
  await profile.click();
  await page.locator("#profile-menu[open] #logout").waitFor();
  assert.ok((await profile.boundingBox()).x + (await profile.boundingBox()).width <= 320);
  await profile.click();
  const launcher = page.getByRole("button", { name: "Поиск разделов", exact: true });
  const catalog = page.locator(".matrix-launcher");
  for (const [id, label, content] of [
    ["ship","Корабль",".ship-inline-model"],
    ["research","Добыча",".module-content h3"],
    ["logistics","Логистика",".logistics-toolbar"],
    ["tasks","Планировщик задач",".planner-workspace"],
    ["galaxy","Галактическая карта","canvas"],
    ["administration","Панель администратора",".administration-categories"],
  ]) {
    await launcher.click();
    await catalog.getByRole("searchbox").fill(label);
    await catalog.getByRole("button",{name:label,exact:true}).click();
    const dialog = page.locator("#window-"+id);
    await dialog.locator(content).first().waitFor();
    const close = dialog.getByRole("button",{name:"Закрыть",exact:true});
    if (id === "administration") {
      const icon = await close.locator(".line-icon").boundingBox();
      const button = await close.boundingBox();
      assert.ok(button.width >= 40 && icon.width === icon.height);
      assert.ok(Math.abs(icon.x + icon.width / 2 - button.x - button.width / 2) <= 1);
      assert.ok(Math.abs(icon.y + icon.height / 2 - button.y - button.height / 2) <= 1);
    } else {
      assert.equal(await close.isVisible(), false);
      assert.equal(await dialog.evaluate(el => el.parentElement.id), "pilot-outlet");
    }
    const layout = await dialog.locator(":scope > .module-content").evaluate(el => ({
      width:el.clientWidth, scroll:el.scrollWidth,
    }));
    assert.ok(layout.scroll <= layout.width + 1, id + " overflows its sheet");
    if (id === "research" || id === "tasks") {
      const grid = dialog.locator(id === "research" ? ".research-layout > aside" : ".planner form").first();
      const columns = await grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" "));
      assert.equal(columns.length, 1, id + " compresses controls side by side");
    }
    if (id === "research") {
      const controls = await dialog.locator(".research-layout .table-wrap").evaluate(el =>
        [el.clientWidth, el.scrollWidth]);
      assert.ok(controls[1] <= controls[0] + 1, "mining action buttons require sideways scrolling");
    }
    if (id === "administration") await close.click();
  }
  assert.equal(g.requests.filter(r => r.method === "POST").length,0);
});

test("Mobile terminal opens the market from the sidebar and returns to the current system", async t => {
  const g = await game(t, { signedIn: true });
  const { page } = g;
  await g.ready();
  await page.setViewportSize({ width: 320, height: 740 });
  const menu = page.getByRole("button", { name: "Разделы пилота" });
  await menu.click();
  await page.locator('#sidebar [data-open="market"]').click();
  const market = page.locator("#pilot-outlet > #window-market");
  await market.getByRole("tab", { name: "Перевозки", exact: true }).click();
  await market.getByText("Создать доставку", { exact: true }).waitFor();
  assert.equal(await menu.getAttribute("aria-expanded"), "false");
  assert.ok((await market.boundingBox()).width <= 320);
  await page.locator('.pilot-heading [data-pilot-section="system"]').click();
  await page.locator('#pilot-outlet [data-map-mode="system"]').waitFor();
  assert.equal(await market.count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});
