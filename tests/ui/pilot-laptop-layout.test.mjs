import assert from "node:assert/strict";
import { test } from "node:test";
import { game } from "./harness.mjs";

test("the laptop layout keeps map controls, navigation, and guide pagination reachable", async (t) => {
  const g = await game(t, {
    signedIn: true,
    role: "admin",
    deviceScaleFactor: 1.25,
  });
  const { page } = g;
  await g.ready();
  const sidebar = page.locator("#sidebar");
  const statusBar = page.locator("body > footer");
  const map = page.locator("#pilot-outlet #window-galaxy");
  const canvas = map.locator("#galaxy-map");
  const legend = map.getByText("Легенда", { exact: true });
  const guide = page.locator("#pilot-outlet #window-guide");
  const pages = guide.getByRole("navigation", { name: "Страницы тем" });
  for (const [width, height] of [[1440, 900], [1366, 768], [1280, 640], [1024, 600]]) {
    await page.setViewportSize({ width, height });
    await sidebar.locator("#current-system-map").click();
    await map.locator('[data-map-mode="system"]').waitFor();
    const bounds = await canvas.boundingBox();
    const footer = await map.locator(".pilot-map-footer").boundingBox();
    const status = await statusBar.boundingBox();
    assert.ok(bounds.width > width / 2 && bounds.height > 235, `${width}×${height}: map area`);
    assert.ok(footer.y + footer.height < status.y, `${width}×${height}: map legend fits`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);

    await sidebar.locator('[data-open="guide"]').click();
    await pages.getByText("Страница 1 из 2").waitFor();
    const pager = await pages.boundingBox();
    assert.ok(pager.y + pager.height < status.y, `${width}×${height}: topic pager fits`);
    await pages.getByRole("button", { name: "Следующая страница" }).click();
    await pages.getByText("Страница 2 из 2").waitFor();
    await pages.getByRole("button", { name: "Предыдущая страница" }).click();
  }

  await sidebar.locator("#current-system-map").click();
  const inspector = map.locator(".map-inspector");
  await inspector.hover();
  await page.mouse.wheel(0, 160);
  await page.waitForFunction(() => document.querySelector(".map-inspector").scrollTop > 0);
  assert.equal(await page.evaluate(() => scrollY), 0);

  await legend.click();
  await map.locator(".map-legend").getByText("Гиперкоридоры", { exact: true }).waitFor();
  const expandedFooter = await map.locator(".pilot-map-footer").boundingBox();
  assert.ok(expandedFooter.y + expandedFooter.height < (await statusBar.boundingBox()).y);
  await legend.click();

  await sidebar.locator('[data-open="market"]').click();
  const market = page.locator("#pilot-outlet #window-market");
  await market.locator('[data-tab="global"]').click();
  await market.getByRole("button", { name: "Забронировать на станции" }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 1024);
  await sidebar.getByRole("button", { name: "Настройки", exact: true }).click();
  await page.locator("#pilot-outlet #window-settings[open]").waitFor();
});
