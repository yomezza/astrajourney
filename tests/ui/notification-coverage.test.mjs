import assert from "node:assert/strict";
import { test } from "node:test";
import { game } from "./harness.mjs";

const category = "00000000-0000-4000-8000-000000000011";
const notice = (id, kind, message, data) => ({
  id, kind, message, data, seen: false, level: "success",
  created_at: "2026-12-01T10:00:00Z",
});

async function selectNotice(g, id) {
  await g.page.locator('[data-notice-id="' + id + '"]').click();
  return g.page.locator(".notification-compact-detail-panel");
}

test("notification preferences use the whole document and offer surveyed deposits", async (t) => {
  const g = await game(t, { signedIn: true });
  let saved = { milestones: true, guide: true, guide_categories: [category] };
  g.data["guide/catalog"] = { categories: [{ id: category, title: "Торговля" }] };
  g.data.workbench.known = [{ star: 1 }];
  const site = g.data.system.sites.find(({ planet }) => planet > 0) || g.data.system.sites.at(-1);
  Object.assign(site, { planet: 101, shared_quota: { capacity: 100 } });
  g.handlers.set("notifications/preferences", ({ req, json }) => {
    if (req.method() === "POST") saved = req.postDataJSON();
    return json(saved);
  });
  await g.ready();
  await g.refresh();
  await g.open("notification-preferences");
  const form = g.page.locator(".notification-preferences");
  assert.ok(await form.getByLabel("Вехи развития").isChecked());
  assert.ok(await form.getByLabel("Торговля").isChecked());
  await form.getByLabel("Открытие порталов").check();
  await form.getByLabel("Исследованная система").selectOption("1");
  await form.getByLabel("Месторождение").selectOption("101");
  await form.getByRole("button", { name: "Добавить подписку" }).click();
  await form.getByRole("button", { name: "Сохранить подписки" }).click();
  await form.getByText("Подписки сохранены").waitFor();
  assert.deepEqual(saved, {
    milestones: true, portals: true, guide: true, corporate_building: false,
    guide_categories: [category], quota_watches: [{ star: 1, object: 101 }],
  });
  await g.page.locator('#window-notification-preferences button[aria-label="Закрыть"]').click();
  await g.open("notification-preferences");
  await form.getByRole("button", { name: "Убрать подписку" }).waitFor();
  assert.ok(await form.getByLabel("Открытие порталов").isChecked());
});

test("inbox links select a real reservation and open a different ship without changing the active one", async (t) => {
  const g = await game(t, { signedIn: true });
  const [active, other] = g.data.fleet.ships;
  g.data["market/global"].reservations = [{
    id: 501, star: 1, station: "port-1", resource: "iron", quantity: 3, cost: 15,
    status: "expired", expires_at: "2026-12-01T10:00:00Z",
  }];
  g.data.notifications = {
    count: 3, unread: 3,
    items: [
      notice(3, "delivery_expired", "Доставка закрыта", { refund: 100, delivery: 404 }),
      notice(2, "ship_bought", "Куплен корабль", { ship: other.id }),
      notice(1, "reservation_expired", "Бронь истекла", { reservation: 501 }),
    ],
  };
  await g.ready();
  await g.refresh();
  await g.open("notifications");
  let detail = await selectNotice(g, 1);
  await detail.getByRole("button", { name: "Открыть бронь" }).click();
  const reservation = g.page.locator('#window-market [data-notice-target="501"]');
  await reservation.waitFor();
  assert.ok(await reservation.evaluate((element) => element === document.activeElement));
  await g.page.locator('#window-market button[aria-label="Закрыть"]').click();
  await detail.getByRole("button", { name: "Закрыть", exact: true }).click();
  detail = await selectNotice(g, 2);
  await detail.getByRole("button", { name: "Корабль" }).click();
  await g.page.locator("#window-ship .ship-information").getByRole("heading", { name: other.name }).waitFor();
  assert.equal(await g.page.locator("#pilot-ship-name").textContent(), active.name);
  assert.equal(g.requests.some((request) => request.method === "POST"), false);
  await g.page.locator('#window-ship button[aria-label="Закрыть"]').click();
  await detail.getByRole("button", { name: "Закрыть", exact: true }).click();
  detail = await selectNotice(g, 3);
  assert.equal(await detail.getByRole("button", { name: "Открыть возврат" }).count(), 0);
  await detail.getByRole("button", { name: "Открыть доставку" }).click();
  await g.page.locator("#toast").getByText("Запись больше недоступна.").waitFor();
});

test("blocked routes expose editing and cancel commands for the affected ship", async (t) => {
  const g = await game(t, { signedIn: true });
  const ship = g.data.expedition.ship;
  Object.assign(ship, { route_problem: "Недостаточно топлива для участка", waypoints: [2] });
  Object.assign(g.data.fleet.ships[0], ship);
  g.handlers.set("workbench", ({ req, json }) => {
    if (req.method() === "POST") {
      delete ship.route_problem;
      ship.waypoints = [];
      Object.assign(g.data.fleet.ships[0], ship);
      delete g.data.fleet.ships[0].route_problem;
      return json({ ok: true });
    }
    return json(g.data.workbench);
  });
  await g.ready();
  await g.refresh();
  await g.open("ship");
  const warning = g.page.locator("#window-ship .ship-route-problem");
  await warning.getByText("Недостаточно топлива для участка").waitFor();
  await warning.getByRole("button", { name: "Изменить маршрут" }).click();
  const route = g.page.locator("#window-galaxy #route-to");
  await route.waitFor();
  assert.equal(await route.evaluate((el) => el.value), "2");
  await g.page.locator("#window-galaxy .ship-route-problem").getByRole("button", {
    name: "Отменить оставшийся маршрут",
  }).click();
  await g.page.waitForFunction(() => !document.querySelector("#window-galaxy .ship-route-problem"));
  assert.deepEqual(g.requests.find((r) => r.method === "POST").body, {
    action: "cancel_route", ship: ship.id,
  });
});
