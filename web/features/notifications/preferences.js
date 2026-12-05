import { api } from "../../core/api.js";
import { I18n } from "../../core/i18n.js";
import { RequestScope, Session } from "../../core/session.js";
import { world } from "../../core/world-store.js";
import { UI, Modules } from "../../ui/runtime.js";

const switches = {
  milestones: "Вехи развития",
  portals: "Открытие порталов",
  guide: "Публикации в справочнике",
  corporate_building: "Изменения корпоративных построек",
};
const tr = (key, params) => I18n.t(key, params);

export function initNotificationPreferences() {
  const id = "notification-preferences";
  const root = Modules.create(id, "Подписки на уведомления", 565, 650, { private: true });
  const n = UI.node;
  const scope = new RequestScope(() => Modules.isOpen(id) && Session.signedIn);
  root.classList.add("notification-preferences");

  window.addEventListener("moduleclose", ({ detail }) => {
    if (detail === id) scope.invalidate();
  });
  window.addEventListener("signedout", () => scope.invalidate());
  Modules.prepare(id, async (signal) => {
    const task = scope.begin();
    const [saved, catalog] = await Promise.all([
      api("notifications/preferences", undefined, signal),
      api("guide/catalog?lang=" + encodeURIComponent(I18n.language), undefined, signal)
        .catch(() => null),
    ]);
    if (!task.current() || signal.aborted) return;
    render(saved, catalog, task);
  });

  function render(saved, catalog, task) {
    const form = n("form"), controls = {};
    let selected = new Set(saved.guide_categories || []);
    let watches = saved.quota_watches || [];
    const siteNames = new Map();
    const watchKey = ({ star, object }) => star + ":" + object;
    const starName = (star) => world.stars.get(star)?.name || "#" + star;
    const fields = n("fieldset");
    fields.append(n("legend", tr("Типы событий")));
    for (const [key, title] of Object.entries(switches)) {
      const field = n("label"), input = n("input");
      input.type = "checkbox";
      input.name = key;
      input.checked = !!saved[key];
      field.append(input, n("span", tr(title)));
      fields.append(field);
      controls[key] = input;
    }

    const categories = n("fieldset");
    categories.append(n("legend", tr("Категории справочника")));
    categories.append(n("p", tr("Без выбранных категорий подписка охватывает весь справочник."), "muted"));
    const names = new Map((catalog?.categories || []).map(({ id, title, name }) => [id, title || name]));
    if (!catalog) categories.append(n("p", tr("Список категорий недоступен. Сохранённый выбор можно удалить."), "muted"));
    const categoryList = n("div", undefined, "notice-preference-categories");
    for (const id of new Set([...selected, ...names.keys()])) {
      const field = n("label"), input = n("input");
      input.type = "checkbox";
      input.checked = selected.has(id);
      input.onchange = () => {
        if (input.checked && selected.size >= 32) {
          input.checked = false;
          status.textContent = tr("Можно выбрать до 32 категорий.");
          return;
        }
        if (input.checked) selected.add(id);
        else selected.delete(id);
        status.textContent = "";
      };
      field.append(input, n("span", names.get(id) || id));
      categoryList.append(field);
    }
    categories.append(categoryList);

    const deposits = n("fieldset");
    deposits.append(n("legend", tr("Восстановление квот добычи")));
    const list = n("ul");
    const systems = [...new Set((Session.data.workbench?.known || []).map(({ star }) => star))];
    const system = n("select"), deposit = n("select");
    const systemField = n("label"), depositField = n("label");
    systemField.append(n("span", tr("Исследованная система")), system);
    depositField.append(n("span", tr("Месторождение")), deposit);
    system.append(new Option(tr("Выберите систему"), ""));
    for (const star of systems) system.append(new Option(starName(star), String(star)));
    let lookup = 0;
    const add = UI.button("Добавить подписку", () => {
      const watch = { star: Number(system.value), object: Number(deposit.value) };
      watches = [...watches, watch];
      drawWatches();
      status.textContent = "";
    });
    function updateAdd() {
      add.disabled = !system.value || !deposit.value || watches.length >= 16 ||
        watches.some(({ star, object }) => star === Number(system.value) && object === Number(deposit.value));
    }
    function drawWatches() {
      list.replaceChildren();
      for (const watch of watches) {
        const name = siteNames.get(watchKey(watch)) || "#" + watch.object;
        const row = n("li");
        const remove = UI.button("Убрать подписку", () => {
          watches = watches.filter((item) => watchKey(item) !== watchKey(watch));
          drawWatches();
        });
        row.append(n("span", starName(watch.star) + " · " + name), remove);
        list.append(row);
      }
      updateAdd();
    }
    system.onchange = async () => {
      const request = ++lookup;
      const star = Number(system.value);
      deposit.replaceChildren(new Option(tr("Выберите месторождение"), ""));
      deposit.disabled = true;
      status.textContent = "";
      updateAdd();
      if (!star) return;
      status.textContent = tr("Загружаем месторождения…");
      try {
        const result = await api("system?id=" + star, undefined, task.signal);
        if (!task.current() || request !== lookup) return;
        for (const site of result.sites || []) {
          if (!site.shared_quota || !Number.isInteger(site.planet) || site.planet < 1) continue;
          siteNames.set(star + ":" + site.planet, site.name);
          deposit.append(new Option(site.name, String(site.planet)));
        }
        deposit.disabled = deposit.options.length === 1;
        status.textContent = deposit.disabled ? tr("В этой системе нет доступных квот.") : "";
        drawWatches();
      } catch (error) {
        if (task.current() && request === lookup) status.textContent = error.message;
      }
    };
    deposit.disabled = true;
    deposit.onchange = updateAdd;
    deposits.append(list, systemField, depositField, add);

    const status = n("p");
    status.setAttribute("role", "status");
    const save = n("button", tr("Сохранить подписки"), "primary");
    save.type = "submit";
    form.append(fields, categories, deposits, save, status);
    drawWatches();
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (save.disabled || !task.current()) return;
      save.disabled = true;
      for (const section of [fields, categories, deposits]) section.disabled = true;
      status.textContent = tr("Сохраняем…");
      try {
        await api("notifications/preferences", {
          ...Object.fromEntries(Object.entries(controls).map(([key, input]) => [key, input.checked])),
          guide_categories: [...selected],
          quota_watches: watches,
        }, task.signal);
        if (task.current()) status.textContent = tr("Подписки сохранены");
      } catch (error) {
        if (task.current()) status.textContent = error.message;
      } finally {
        if (task.current()) {
          save.disabled = false;
          for (const section of [fields, categories, deposits]) section.disabled = false;
        }
      }
    };
    root.replaceChildren(form);
  }
  return () => Modules.open(id);
}
