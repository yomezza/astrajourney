import { I18n } from "../../core/i18n.js";
import { Format } from "../../core/format.js";
import { node } from "../../ui/dom.js";
import { lineIcon } from "../../ui/icons.js";

const tr = (key) => I18n.t(key);
const decisions = {
  resolved: "Подтверждена",
  rejected: "Отклонена",
};

export function chatNotices(read, failed) {
  const panel = node("section", undefined, "chat-notice-panel");
  panel.id = "chat-notice-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", tr("Уведомления чата"));
  const button = node("button", undefined, "chat-icon chat-notice-toggle");
  button.type = "button";
  button.hidden = true;
  button.dataset.label = "Уведомления чата";
  button.setAttribute("aria-label", tr("Уведомления чата"));
  button.setAttribute("aria-controls", panel.id);
  button.setAttribute("aria-expanded", "false");
  const count = node("span", undefined, "chat-count");
  button.append(lineIcon("notifications"), count);
  const acknowledged = new Set(), pending = new Set();
  let notices = [], version = 0, signature = "";
  const unread = (item) => !item.seen_at && !acknowledged.has(item.id);
  function paintCount() {
    const total = notices.filter(unread).length;
    count.hidden = !total;
    count.textContent = total > 99 ? "99+" : String(total);
  }
  function toggle(open) {
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  }
  button.onclick = () => toggle(panel.hidden);

  async function mark(item, card, action) {
    if (!unread(item) || pending.has(item.id)) return;
    const generation = version;
    pending.add(item.id);
    action.disabled = true;
    try {
      await read(item.id);
      if (generation !== version) return;
      acknowledged.add(item.id);
      for (const row of panel.querySelectorAll("article")) {
        if (row.dataset.notice !== item.id) continue;
        row.classList.remove("unread");
        row.querySelector("button")?.remove();
      }
      paintCount();
    } catch (error) {
      if (generation !== version) return;
      failed(error);
      const retry = card.isConnected ? action :
        [...panel.querySelectorAll("article")].find((row) => row.dataset.notice === item.id)?.querySelector("button");
      if (retry) retry.disabled = false;
    } finally {
      if (generation === version) pending.delete(item.id);
    }
  }

  function update(items) {
    notices = items;
    button.hidden = !items.length;
    if (!items.length) toggle(false);
    const retained = new Set(items.map(({ id }) => id));
    for (const id of acknowledged) if (!retained.has(id)) acknowledged.delete(id);
    paintCount();
    const key = JSON.stringify(items);
    if (signature === key) return;
    signature = key;
    const cards = items.map((item) => {
      const row = node("article", undefined, "chat-notice");
      row.dataset.notice = item.id;
      row.classList.toggle("unread", unread(item));
      const time = node("time", Format.timestamp(item.created_at));
      time.dateTime = item.created_at;
      row.append(node("p", item.message), time);
      if (item.data?.decision) {
        const decision = decisions[item.data.decision] || item.data.decision;
        row.append(node("p", tr("Решение по жалобе") + " · " + tr(decision)));
      }
      if (item.data?.company) row.append(node("p", tr("Корпорация") + " #" + item.data.company));
      if (item.data?.expires_at)
        row.append(node("p", tr("Отправка ограничена до") + " " + Format.timestamp(item.data.expires_at)));
      if (unread(item)) {
        const action = node("button", tr("Отметить прочитанным"));
        action.type = "button";
        action.disabled = pending.has(item.id);
        action.onclick = () => mark(item, row, action);
        row.append(action);
      }
      return row;
    });
    const retainedScroll = panel.scrollTop;
    panel.replaceChildren(...cards);
    panel.scrollTop = retainedScroll;
  }

  return {
    button, panel, update,
    clear() {
      version++;
      acknowledged.clear();
      pending.clear();
      update([]);
    },
  };
}
