import assert from "node:assert/strict";
import { test } from "node:test";
import { game } from "./harness.mjs";

test("the pilot pages reuse the production map and feature instances", async (t) => {
  const g = await game(t, { signedIn: true });
  const { page } = g;
  await g.ready();
  const outlet = page.locator("#pilot-outlet");
  await outlet.locator('[data-map-mode="system"]').waitFor();
  const map = await outlet.locator("#galaxy-map").elementHandle();
  assert.equal(await outlet.locator("dialog").count(), 0);
  assert.equal(await outlet.locator(".pilot-map-panel > .map-canvas-wrap > canvas").count(), 1);
  assert.equal(await outlet.locator(".pilot-map-details .pilot-selection-image").count(), 1);
  await page.locator('#sidebar [data-open="galaxy"]').click();
  await outlet.locator('[data-map-mode="galaxy"]').waitFor();
  assert.equal(await map.evaluate(el => el === document.getElementById("galaxy-map")), true);
  await page.locator('#sidebar [data-open="ship"]').click();
  await outlet.locator("#window-ship .ship-inline-model").waitFor();
  await page.locator('#sidebar [data-open="cargo"]').click();
  await outlet.locator("#window-cargo[open]").waitFor();
  assert.equal(await page.locator("#window-ship").evaluate(el => el.open), false);
  await page.locator("#current-system-map").click();
  await outlet.locator('[data-map-mode="system"]').waitFor();
  assert.equal(await map.evaluate(el => el === document.getElementById("galaxy-map")), true);
  assert.equal(g.requests.some(request => request.path === "workspaces"), false);
  assert.equal(g.requests.some(request => request.method === "POST"), false);
});
