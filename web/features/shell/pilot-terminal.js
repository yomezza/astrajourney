import { assetURL } from "../../core/assets.js";
import { Format } from "../../core/format.js";
import { I18n } from "../../core/i18n.js";
import { Session } from "../../core/session.js";
import { usedCargo } from "../../core/ship-capacity.js";
import { node } from "../../ui/dom.js";
import { Modules } from "../../ui/runtime.js";

const sections = {
  system: "Карта системы",
  galaxy: "Галактическая карта",
  ship: "Корабль",
  cargo: "Трюм",
  research: "Добыча",
  tasks: "Планировщик задач",
  logistics: "Логистика",
  market: "Рынок",
  finance: "История финансов",
  studies: "Исследования",
  colonies: "Колонии",
  corporations: "Корпорация",
  portal: "Портал Эдема",
  guide: "Руководство пилота",
  ideas: "Предложить идею",
  profile: "Профиль игрока",
  settings: "Настройки",
};

export function initPilotTerminal() {
  const page = document.getElementById("pilot-page");
  const outlet = document.getElementById("pilot-outlet");
  const heading = document.getElementById("pilot-heading");
  const title = document.getElementById("pilot-page-title");
  const cards = document.getElementById("pilot-flight-cards");
  const summary = document.getElementById("pilot-ship-summary");
  const sidebar = document.getElementById("sidebar");
  const menu = document.getElementById("pilot-menu-toggle");
  const tr = (label) => I18n.t(label);
  let current = "", moduleID = "", shipSnapshot;

  function setMenu(open) {
    sidebar.classList.toggle("pilot-nav-open", open);
    menu.setAttribute("aria-expanded", String(open));
  }

  function markNavigation(section) {
    for (const button of sidebar.querySelectorAll("[data-pilot-section]")) {
      if (button.dataset.pilotSection === section) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
  }

  function openSection(section, { focus = true } = {}) {
    if (!Session.signedIn || document.body.classList.contains("planet-mode")) return false;
    if (!Object.hasOwn(sections, section)) return false;
    const map = section === "system" || section === "galaxy";
    const next = map ? "galaxy" : section;
    const previous = moduleID;
    const changed = section !== current;
    current = section;
    moduleID = next;
    if (previous && previous !== next) Modules.close(previous);
    heading.hidden = map;
    cards.hidden = !map;
    page.dataset.section = section;
    title.textContent = tr(sections[section]);

    if (changed || !Modules.isOpen(next)) {
      Modules.showPage(next, outlet);
    }
    if (map) window.dispatchEvent(new Event(section === "system" ? "showcurrentsystem" : "showgalaxy"));
    markNavigation(section);
    setMenu(false);
    if (focus) {
      window.scrollTo(0, 0);
      (map ? outlet : title).focus({ preventScroll: true });
    }
    return true;
  }

  function renderShip(force = false) {
    const ship = Session.data.expedition?.ship;
    if (!ship) return;
    const cargo = usedCargo(ship);
    const values = [ship.name, ship.spec?.name, ship.spec?.role, ship.spec?.model,
      ship.fuel, ship.spec?.fuel, cargo, ship.spec?.cargo];
    const snapshot = JSON.stringify(values);
    if (!force && snapshot === shipSnapshot) return;
    shipSnapshot = snapshot;
    const identity = node("div", undefined, "pilot-ship-identity");
    if (ship.spec?.model) {
      const image = node("img");
      image.alt = "";
      image.src = assetURL("/" + ship.spec.model);
      image.decoding = "async";
      identity.append(image);
    }
    const label = node("div");
    label.append(node("strong", ship.name || tr(ship.spec?.name || "Корабль")));
    if (ship.spec?.role) label.append(node("small", tr(ship.spec.role)));
    identity.append(label);
    const fields = node("div", undefined, "pilot-ship-gauges");
    for (const [label, value, capacity] of [
      ["Топливо", ship.fuel, ship.spec?.fuel],
      ["Трюм", cargo, ship.spec?.cargo],
    ]) {
      const field = node("div");
      const caption = node("div", undefined, "pilot-gauge-caption");
      caption.append(node("span", tr(label)), node("strong", Format.number(value) + " / " + Format.number(capacity)));
      field.append(caption);
      if (Number.isFinite(capacity) && capacity > 0) {
        const meter = node("meter");
        meter.max = capacity;
        meter.value = value;
        meter.setAttribute("aria-label", tr(label));
        field.append(meter);
      }
      fields.append(field);
    }
    summary.replaceChildren(identity, fields);
  }

  const map = document.querySelector("#window-galaxy .galaxy-content");
  new MutationObserver(() => {
    if (moduleID !== "galaxy" || !outlet.contains(map)) return;
    current = map.dataset.mapMode === "galaxy" ? "galaxy" : "system";
    page.dataset.section = current;
    markNavigation(current);
  }).observe(map, { attributeFilter: ["data-map-mode"] });

  menu.onclick = () => setMenu(!sidebar.classList.contains("pilot-nav-open"));
  document.addEventListener("click", event => {
    const trigger = event.target.closest("[data-pilot-section]");
    if (trigger && openSection(trigger.dataset.pilotSection)) {
      event.preventDefault();
      if (trigger.closest("#profile-menu")) document.getElementById("profile-menu").open = false;
    }
    if (event.target.closest("#sidebar button[data-open]") ||
        (!sidebar.contains(event.target) && !menu.contains(event.target))) setMenu(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !sidebar.classList.contains("pilot-nav-open")) return;
    setMenu(false);
    menu.focus();
  });
  window.addEventListener("gamedata", () => {
    if (!current) openSection("system", { focus: false });
    renderShip();
  });
  window.addEventListener("modulepageopen", ({ detail }) => {
    if (detail !== "galaxy" || moduleID === "galaxy") return;
    const previous = moduleID;
    current = map.dataset.mapMode === "galaxy" ? "galaxy" : "system";
    moduleID = detail;
    if (previous) Modules.close(previous);
    heading.hidden = true;
    cards.hidden = false;
    page.dataset.section = current;
    markNavigation(current);
  });
  window.addEventListener("languagechange", () => {
    if (current) title.textContent = tr(sections[current]);
    renderShip(true);
  });
  window.addEventListener("moduleclose", ({ detail }) => {
    if (detail !== moduleID || !Session.signedIn) return;
    current = moduleID = "";
    if (detail !== "galaxy") openSection("system", { focus: false });
  });
  window.addEventListener("signedout", () => {
    current = moduleID = "";
    shipSnapshot = undefined;
    summary.replaceChildren();
    setMenu(false);
  });
  return openSection;
}
