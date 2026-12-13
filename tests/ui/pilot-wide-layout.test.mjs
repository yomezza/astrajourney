import assert from "node:assert/strict";
import { test } from "node:test";
import { game } from "./harness.mjs";

for (const [label, viewport, deviceScaleFactor] of [
  ["4K at 125% scaling", { width: 3072, height: 1728 }, 1.25],
  ["32:9", { width: 5120, height: 1440 }, 1],
  ["4K at native scale", { width: 3840, height: 2160 }, 1],
]) {
  test(`the pilot terminal adapts to ${label}`, async (t) => {
    const g = await game(t, { signedIn: true, viewport, deviceScaleFactor });
    const { page } = g;
    await g.ready();
    const atlas = page.locator("#pilot-outlet #window-galaxy");
    const canvas = atlas.locator("#galaxy-map");
    const sidebar = page.locator("#sidebar");
    const mapModes = atlas.locator(".atlas-modes");
    await atlas.locator('[data-map-mode="system"]').waitFor();
    await page.waitForFunction(() => {
      const map = document.getElementById("galaxy-map");
      return map.width === Math.round(map.clientWidth * devicePixelRatio) &&
        map.height === Math.round(map.clientHeight * devicePixelRatio);
    });
    const mapBox = await canvas.boundingBox();
    const flight = await page.locator("#pilot-flight-cards").boundingBox();
    assert.ok(mapBox.width > viewport.width / 2);
    assert.ok(mapBox.height > 640);
    assert.ok(flight.x > mapBox.x + mapBox.width && flight.y < mapBox.y);
    assert.ok(flight.x + flight.width <= viewport.width);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
    const mapFooter = await atlas.locator(".pilot-map-footer").boundingBox();
    const statusBar = await page.locator("body > footer").boundingBox();
    assert.ok(mapFooter.y + mapFooter.height <= statusBar.y, "the terminal footer must leave the map legend visible");

    await mapModes.getByRole("button", { name: "Галактика", exact: true }).click();
    await atlas.locator('[data-map-mode="galaxy"]').waitFor();
    const zoomLabel = atlas.locator(".zoom-label");
    const zoom = await zoomLabel.textContent();
    await page.mouse.move(mapBox.x + mapBox.width / 2, mapBox.y + mapBox.height / 2);
    await page.mouse.wheel(0, -180);
    await page.waitForFunction(
      (zoom) => document.querySelector("#window-galaxy .zoom-label").textContent !== zoom,
      zoom,
    );
    await mapModes.getByRole("button", { name: "Карта текущей системы", exact: true }).click();
    await atlas.locator('[data-map-mode="system"]').waitFor();

    await sidebar.locator('[data-open="market"]').click();
    const market = page.locator("#pilot-outlet #window-market[open]");
    await market.waitFor();
    assert.ok((await market.boundingBox()).width > 1920);
    await sidebar.locator('[data-open="guide"]').click();
    const guide = page.locator("#pilot-outlet #window-guide[open]");
    await guide.locator(".guide-title").waitFor();
    assert.ok((await guide.boundingBox()).width <= 1440);
    assert.ok((await guide.locator(".article-pane").boundingBox()).width <= 800);
  });
}

test("canvas resizing keeps fractional scaling stable and limits large backing buffers", async (t) => {
  const g = await game(t, { deviceScaleFactor: 1.25 });
  const result = await g.page.evaluate(async () => {
    const { resizeMapCanvas } = await import("/core/map-canvas.js");
    const canvas = document.createElement("canvas");
    const changes = new MutationObserver(() => {});
    changes.observe(canvas, { attributes: true });
    const ratio = resizeMapCanvas(canvas, 1003, 701);
    const [width, height] = [canvas.width, canvas.height];
    changes.takeRecords();
    resizeMapCanvas(canvas, 1003, 701);
    const reallocations = changes.takeRecords().length;
    const boundedRatio = resizeMapCanvas(canvas, 5120, 1440);
    changes.disconnect();
    return { ratio, width, height, reallocations, boundedRatio, pixels: canvas.width * canvas.height };
  });
  assert.deepEqual([result.ratio, result.width, result.height, result.reallocations], [1.25, 1254, 876, 0]);
  assert.ok(result.boundedRatio < 1.25);
  assert.ok(Math.abs(result.pixels - 3840 * 2160) < 8192);
});
