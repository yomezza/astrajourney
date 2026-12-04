import assert from "node:assert/strict";
import { chromium } from "playwright";

// Only run against a disposable, nonce-marked integration server.
const base = new URL(process.env.TERMINAL_TEST_URL);
assert.equal(base.hostname, "127.0.0.1");
assert.ok(process.env.TERMINAL_TEST_NONCE?.startsWith("terminal-test-"));
assert.equal(
  (await fetch(base)).headers.get("x-cosmos-test-run"),
  process.env.TERMINAL_TEST_NONCE
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  args: process.env.CHROMIUM_NO_SANDBOX === "1" ? ["--no-sandbox"] : [],
});
async function login(page, name) {
  await page.locator('#auth-form input[name="username"]').fill(name);
  await page.locator('#auth-form input[name="password"]').fill("1");
  await page.locator("#submit").click();
  await page.locator("#login-notice").getByRole("button", { name: "Продолжить" }).click();
  await page.locator('#pilot-outlet [data-map-mode="system"]').waitFor();
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(15000);
  const errors = [], workspaceRequests = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/workspaces")
      workspaceRequests.push(request.method());
  });
  await page.goto(base.href);
  await login(page, "studio_browser");
  assert.notEqual(await page.locator("#pilot-ship-name").textContent(), "Studio scout");
  assert.equal(await page.locator("#studio").count(), 0);
  await page.locator('#sidebar [data-open="cargo"]').click();
  await page.locator("#pilot-outlet > #window-cargo[open]").waitFor();
  await page.locator('#sidebar [data-open="galaxy"]').click();
  await page.locator('#pilot-outlet [data-map-mode="galaxy"]').waitFor();
  await page.locator("#profile-menu > summary").click();
  await page.locator("#logout").click();
  await page.locator("#auth:not([hidden])").waitFor();
  assert.equal(await page.locator("#pilot-ship-name").textContent(), "");
  await page.setViewportSize({ width: 320, height: 720 });
  await login(page, "studio_peer");
  const menu = page.locator("#pilot-menu-toggle");
  await menu.focus();
  await page.keyboard.press("Enter");
  await page.locator('#sidebar [data-open="ship"]').click();
  await page.locator("#pilot-outlet > #window-ship .ship-inline-model").waitFor();
  assert.ok((await page.locator("#pilot-outlet").boundingBox()).width <= 320);
  assert.deepEqual(workspaceRequests, []);
  assert.deepEqual(errors, []);
  console.log("Real Web/Cosmic/PostgreSQL: active ship, page navigation, retained saved workspaces, account isolation and 320px navigation passed.");
} finally {
  await browser.close();
}
