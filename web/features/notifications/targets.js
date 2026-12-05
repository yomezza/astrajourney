import { I18n } from "../../core/i18n.js";
import { Modules } from "../../ui/runtime.js";
import { Game } from "../runtime.js";
import { loadPlanet } from "../planet/loader.js";

export function noticeID(value) {
  const id = typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value))
    ? Number(value)
    : 0;
  return Number.isSafeInteger(id) && id > 0 ? id : 0;
}

export function noticeActions(item, targets) {
  const data = item.data || {}, kind = item.kind || "";
  const actions = [];
  const add = (field, text, open) => {
    const id = noticeID(data[field]);
    if (id) actions.push([text, (task) => open(id, task)]);
  };
  add("delivery", "Открыть доставку", targets.delivery);
  add("reservation", "Открыть бронь", targets.reservation);
  add("order", "Открыть предложение", targets.order);
  add("project", "Открыть проект", item.kind === "project_complete" ||
    kind.startsWith("company_project_") ? targets.corporateProject : async (id, task) => {
      const planet = await loadPlanet();
      if (task.current()) return planet.project(id);
    });
  // Other producers use refund for an amount rather than a colony refund ID.
  if (kind.startsWith("colony_refund_"))
    add("refund", "Открыть возврат", async (id, task) => {
      const planet = await loadPlanet();
      if (task.current()) return planet.manager(false, id);
    });
  add("task", "Открыть задачу", targets.task);
  add("idea", "Открыть идею", (id, task) => Game.openIdea(id, task));
  add("ship", "Корабль", targets.ship);
  if (["landing_ready", "landing_unavailable", "landing_restored"].includes(item.kind)) {
    const star = noticeID(data.star);
    const planet = noticeID(data.planet_index ?? data.planet);
    if (star && planet) actions.push(["Открыть поверхность", async (task) => {
      const feature = await loadPlanet();
      if (task.current()) return feature.open(star, planet);
    }]);
  }
  add("star", "На карте", async (id, task) => {
    await Modules.open("galaxy");
    if (task.current())
      window.dispatchEvent(new CustomEvent("showstar", { detail: id }));
  });
  if (item.kind === "mining_complete") actions.push(["Трюм", () => Modules.open("cargo")]);
  if (item.kind === "profile_upgrade") actions.push(["Профиль игрока", () => Modules.open("profile")]);
  if (item.kind === "portal_open") actions.push(["Портал Эдема", () => Modules.open("portal")]);
  if (item.kind === "guide_published") {
    const id = typeof data.article === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data.article)
      ? data.article
      : "";
    actions.push(["Руководство пилота", () => id ? Game.openGuide(id) : Modules.open("guide")]);
  }
  if (kind.startsWith("company_") && !noticeID(data.project))
    actions.push(["Корпорация", () => Modules.open("corporations")]);
  return actions;
}

export function targetUnavailable() {
  return new Error(I18n.t("Запись больше недоступна."));
}
