import { Session, RequestScope } from "../../core/session.js";
import { I18n } from "../../core/i18n.js";
import { Preferences } from "../../core/preferences.js";
import { api } from "../../core/api.js";
import { Format } from "../../core/format.js";
import { UI, Modules } from "../../ui/runtime.js";
import { notify } from "../../ui/feedback.js";
import { pager } from "../../ui/pager.js";
import { gameCards, renderGameArticle } from "./game-catalog.js";
import { renderBlocks } from "./blocks.js";

const categories = {
  "game:resources": "Ресурсы",
  "game:ships": "Корабли",
  "game:objects": "Космические объекты",
  "game:technical": "Техническая информация",
};
const topicsPerPage = 10;

export function createGuide({ roots, shipStats, filterShipyards }) {
  const root = roots.guide,
    n = UI.node,
    b = UI.button,
    tr = (s, parameters) => I18n.t(s, parameters),
    requests = new RequestScope();
  let owner = null,
    nodes = null,
    query = "",
    tab = "all",
    category = "",
    page = 1,
    selected = "game:resource:iron",
    favorites = new Set(),
    recent = [],
    cms = [],
    categoryRows = [],
    assets = {},
    loading = false,
    loadedAt = 0,
    revision = 0,
    articleToken = 0,
    indexKey = "",
    readerKey = "",
    searchHits = null,
    searchTimer = null;
  const searching = new RequestScope();
  const preference = () =>
    Preferences.key("guide", { account: owner, version: 1 });
  const save = () =>
    Preferences.write(preference(), {
      favorites: [...favorites].slice(0, 500),
      recent: recent.slice(0, 50),
    });
  const all = () => [
    ...gameCards().map((v) => ({
      ...v,
      title: tr(v.name),
      summary: tr(v.desc || ""),
      source: "game",
      category_id: v.category,
    })),
    ...cms,
  ];
  const categoryTitle = (id) => {
    if (categories[id]) return tr(categories[id]);
    const row = categoryRows.find((c) => c.id === id);
    if (!row) return tr("База знаний");
    return row.title + (row.fallback ? " · RU" : "");
  };
  function account() {
    const id = Session.data.state?.user.id;
    if (id !== owner) {
      clear();
      owner = id;
      const stored = Preferences.read(
        preference(),
        {},
        (v) => v && typeof v === "object",
      );
      favorites = new Set(
        Array.isArray(stored.favorites)
          ? stored.favorites.filter((v) => typeof v === "string").slice(0, 500)
          : [],
      );
      recent = Array.isArray(stored.recent)
        ? stored.recent.filter((v) => typeof v === "string").slice(0, 50)
        : [];
    }
  }
  function layout() {
    if (nodes && root.contains(nodes.body)) return;
    const body = n("div", undefined, "mode-c"),
      index = n("aside", undefined, "c-index"),
      controls = n("div", undefined, "guide-controls"),
      top = n("div", undefined, "guide-index-heading"),
      count = n("small", undefined, "guide-count"),
      searchWrap = n("div", undefined, "c-big-search"),
      search = n("input"),
      tabs = n("div", undefined, "c-tabs"),
      categorySelect = n("select", undefined, "guide-category"),
      list = n("div", undefined, "guide-topics guide-scroll"),
      pages = n("nav", undefined, "guide-pages"),
      reader = n("div", undefined, "guide-reader"),
      reading = n("div", undefined, "c-reading guide-scroll"),
      back = b("← К списку тем", () => {
        body.dataset.view = "list";
        (list.querySelector(".result-row.active") ??
          list.querySelector(".result-row") ?? search).focus();
      });
    back.className = "guide-back";
    body.dataset.view = "list";
    top.append(n("h2", tr("Темы")), count);
    index.setAttribute("aria-label", tr("Темы"));
    count.setAttribute("aria-live", "polite");
    categorySelect.setAttribute("aria-label", tr("Категория тем"));
    pages.setAttribute("aria-label", tr("Страницы тем"));
    reading.setAttribute("role", "region");
    reading.setAttribute("aria-label", tr("Текст статьи"));
    search.type = "search";
    search.value = query;
    search.placeholder = tr("Что вы хотите узнать?");
    search.setAttribute("aria-label", tr("Поиск по базе знаний"));
    search.oninput = () => {
      query = search.value;
      searching.invalidate();
      searchHits = null;
      resetPage();
      clearTimeout(searchTimer);
      searchTimer = setTimeout(searchCMS, 220);
    };
    searchWrap.append(search);
    categorySelect.onchange = () => {
      category = categorySelect.value;
      resetPage();
    };
    for (const [value, title] of [
      ["all", "Все темы"],
      ["favorites", "Избранное"],
      ["recent", "Недавние"],
    ]) {
      const button = b(title, () => {
        if (tab === value) return;
        tab = value;
        resetPage();
      });
      button.dataset.tab = value;
      tabs.append(button);
    }
    controls.append(top, searchWrap, tabs, categorySelect);
    index.append(controls, list, pages);
    reader.append(back, reading);
    body.append(index, reader);
    root.replaceChildren(body);
    nodes = { body, count, tabs, reading, categorySelect, list, pages, articlePages: null };
    indexKey = readerKey = "";
  }
  function filtered(catalogue) {
    let list = catalogue;
    const q = query.trim().toLocaleLowerCase(I18n.language);
    if (category) list = list.filter((v) => v.category_id === category);
    if (tab === "favorites") list = list.filter((v) => favorites.has(v.id));
    if (tab === "recent")
      list = recent.map((id) => list.find((v) => v.id === id)).filter(Boolean);
    return list.filter((v) =>
      v.source === "article" && searchHits !== null
        ? searchHits.has(v.id)
        : !q ||
          [
            v.title,
            v.summary,
            v.code,
            categoryTitle(v.category_id),
            v.subcategory,
          ].some((s) =>
            String(s || "")
              .toLocaleLowerCase(I18n.language)
              .includes(q),
          ),
    );
  }
  function resetPage() {
    page = 1;
    nodes.list.scrollTop = 0;
    drawList();
  }
  function drawList({ reveal = false } = {}) {
    if (!nodes) return;
    const catalogue = all(),
      options = [...new Set(catalogue.map((v) => v.category_id))]
        .map((id) => [id, categoryTitle(id)])
        .sort((a, b) => a[1].localeCompare(b[1], I18n.language));
    if (category && !options.some(([id]) => id === category)) {
      category = "";
      page = 1;
    }
    const list = filtered(catalogue),
      pageCount = Math.max(1, Math.ceil(list.length / topicsPerPage)),
      at = list.findIndex((v) => v.id === selected),
      previousPage = page;
    page = reveal && at >= 0 ? Math.floor(at / topicsPerPage) + 1 : Math.min(page, pageCount);
    const offset = (page - 1) * topicsPerPage,
      visible = list.slice(offset, offset + topicsPerPage),
      key = JSON.stringify([visible, options, page, tab, I18n.language]);
    const count = tr("Всего {count}", { count: Format.quantity(list.length) });
    if (nodes.count.textContent !== count) nodes.count.textContent = count;
    for (const t of nodes.tabs.children) {
      t.classList.toggle("active", t.dataset.tab === tab);
      t.setAttribute("aria-pressed", String(t.dataset.tab === tab));
    }
    const optionsKey = JSON.stringify(options);
    if (nodes.categorySelect.dataset.options !== optionsKey) {
      nodes.categorySelect.dataset.options = optionsKey;
      nodes.categorySelect.replaceChildren(
        ...[["", tr("Все категории")], ...options].map(([id, title]) => {
          const option = n("option", title);
          option.value = id;
          return option;
        }),
      );
      nodes.categorySelect.value = category;
    }
    if (indexKey !== key) {
      indexKey = key;
      const scroll = nodes.list.scrollTop;
      nodes.list.replaceChildren(
        ...visible.map((item) => {
          const button = b("", () => openArticle(item.id));
          button.className = "result-row";
          button.dataset.article = item.id;
          const text = n("span");
          text.append(
            n("strong", item.title),
            n("small", categoryTitle(item.category_id)),
          );
          const arrow = n("span", "›", "guide-topic-arrow");
          arrow.setAttribute("aria-hidden", "true");
          button.append(text, arrow);
          return button;
        }),
      );
      if (!list.length) {
        const empty = n("div", undefined, "result-empty");
        empty.append(
          n(
            "b",
            tr(
              tab === "favorites"
                ? "Избранное пусто"
                : tab === "recent"
                  ? "История просмотров пуста"
                  : "Совпадений не найдено",
            ),
          ),
          n("span", tr("Измените запрос или фильтр.")),
        );
        nodes.list.append(empty);
      }
      nodes.list.scrollTop = previousPage === page ? scroll : 0;
    }
    drawTopicPages(pageCount);
    for (const row of nodes.list.querySelectorAll(".result-row")) {
      row.classList.toggle("active", row.dataset.article === selected);
      if (row.dataset.article === selected) row.setAttribute("aria-current", "true");
      else row.removeAttribute("aria-current");
    }
    drawArticlePages(list, at);
  }
  function drawTopicPages(pageCount) {
    const key = page + "/" + pageCount;
    if (nodes.pages.dataset.pages === key) return;
    nodes.pages.dataset.pages = key;
    nodes.pages.hidden = pageCount === 1;
    nodes.pages.replaceChildren();
    if (pageCount === 1) return;
    const controls = pager({
      page,
      pages: pageCount,
      label: tr("Страница {page} из {pages}", { page, pages: pageCount }),
      change(next) {
        const direction = next > page ? "lastElementChild" : "firstElementChild";
        page = next;
        nodes.list.scrollTop = 0;
        drawList();
        const controls = nodes.pages.firstElementChild;
        const button = controls[direction];
        (button.disabled ? controls.querySelector("button:enabled") : button).focus();
      },
    });
    controls.firstElementChild.setAttribute("aria-label", tr("Предыдущая страница"));
    controls.lastElementChild.setAttribute("aria-label", tr("Следующая страница"));
    controls.querySelector("span").setAttribute("aria-live", "polite");
    nodes.pages.append(controls);
  }
  function drawArticlePages(list, at) {
    const navigation = nodes.articlePages;
    if (!navigation) return;
    const previous = list[at - 1], next = list[at + 1];
    const key = JSON.stringify([at, list.length, previous?.id, next?.id]);
    if (navigation.dataset.pages === key) return;
    navigation.dataset.pages = key;
    navigation.hidden = list.length < 2 || at < 0;
    if (navigation.hidden) return;
    navigation.replaceChildren(
      b("← Предыдущая", () => openArticle(previous.id), !previous),
      n("small", (at + 1) + " / " + list.length),
      b("Следующая →", () => openArticle(next.id), !next),
    );
  }
  function canonical(id) {
    id = { belt: "asteroids", ice: "ice-field", volcanic: "lava" }[id] || id;
    if (id.startsWith("game:") || cms.some((v) => v.id === id)) return id;
    const cards = gameCards();
    return (
      cards.find((v) => v.id === "game:resource:" + id)?.id ||
      cards.find((v) => v.id === "game:ship:" + id.replace(/^ship-/, ""))?.id ||
      cards.find((v) => v.id === "game:object:" + id)?.id ||
      (id === "experience" ? "game:technical:experience" : id)
    );
  }
  async function openArticle(id, { remember = true, force = false, reveal = remember } = {}) {
    if (!Session.signedIn) return;
    account();
    layout();
    const previous = selected;
    selected = canonical(id);
    const item = all().find((v) => v.id === selected);
    const epoch = Session.epoch;
    if (remember && item) {
      recent = [selected, ...recent.filter((v) => v !== selected)].slice(0, 50);
      save();
    }
    if (remember) nodes.body.dataset.view = "article";
    drawList({ reveal });
    if (!item) {
      ++articleToken;
      readerKey = "";
      nodes.articlePages = null;
      nodes.reading.replaceChildren(n("p", tr("Материал недоступен")));
      return;
    }
    const key = JSON.stringify([item, I18n.language, favorites.has(selected)]);
    if (readerKey === key && !force) {
      if (remember) nodes.reading.querySelector(".guide-title")?.focus({ preventScroll: true });
      return;
    }
    readerKey = key;
    const token = ++articleToken;
    const top = previous === selected ? nodes.reading.scrollTop : 0;
    const pane = n("article", undefined, "article-pane"),
      header = n("div", undefined, "guide-article-header"),
      line = n("div", undefined, "article-topline"),
      heading = n("h2", item.title, "guide-title"),
      content = n("div", undefined, "guide-article-content"),
      pagination = n("nav", undefined, "reader-pagination");
    line.append(
      n("span", categoryTitle(item.category_id), "guide-eyebrow"),
      n(
        "span",
        tr(
          item.source === "game"
            ? "Игровой справочник"
            : "Опубликованная статья",
        ),
        "article-source",
      ),
    );
    const fav = b(
      favorites.has(selected) ? "В избранном" : "В избранное",
      () => {
        favorites.has(item.id)
          ? favorites.delete(item.id)
          : favorites.add(item.id);
        save();
        openArticle(item.id, { remember: false, force: true });
        nodes.reading.querySelector(".guide-favorite").focus({ preventScroll: true });
      },
    );
    fav.className = "guide-favorite";
    fav.setAttribute("aria-pressed", String(favorites.has(selected)));
    line.append(fav);
    heading.tabIndex = -1;
    header.append(line, heading);
    if (item.summary) header.append(n("p", item.summary, "guide-summary"));
    pagination.setAttribute("aria-label", tr("Соседние темы"));
    pane.append(header, content, pagination);
    nodes.reading.replaceChildren(pane);
    nodes.articlePages = pagination;
    const list = filtered(all());
    drawArticlePages(list, list.findIndex((v) => v.id === selected));
    nodes.reading.scrollTop = top;
    if (remember) heading.focus({ preventScroll: true });
    if (item.source === "game")
      renderGameArticle(content, item, {
        shipStats,
        filterShipyards,
        open: openArticle,
      });
    else
      try {
        const article = await api(
          "guide/articles/" +
            encodeURIComponent(item.id) +
            "?lang=" +
            I18n.language,
        );
        if (
          token !== articleToken ||
          epoch !== Session.epoch ||
          !Session.signedIn ||
          !pane.isConnected
        )
          return;
        if (article.fallback)
          content.append(
            n(
              "p",
              tr("Перевод отсутствует: показана русская публикация"),
              "guide-fallback",
            ),
          );
        renderBlocks(content, article.blocks, { open: openArticle, assets });
        const inlineTargets = new Set();
        const visit = (parts) => {
          for (const v of parts || []) {
            if (v.type === "image") inlineTargets.add(v.target);
            visit(v.children);
          }
        };
        for (const block of article.blocks || []) visit(block.content);
        for (const media of article.media || []) {
          if (media.unavailable) {
            content.append(n("p", tr("Ресурс недоступен"), "muted"));
            continue;
          }
          if (
            inlineTargets.has("builtin:" + media.builtin_asset_key) ||
            inlineTargets.has("media:" + media.uploaded_media_id)
          )
            continue;
          const asset = media.asset;
          if (asset && media.role === "hologram")
            content.append(
              UI.hologram(
                asset.path.replace(/^\//, ""),
                media.caption || item.title,
                "object-hologram",
              ),
            );
          else {
            const img = n("img");
            img.className = "guide-illustration";
            img.loading = "lazy";
            img.alt =
              media.caption ||
              (I18n.language === "en" ? media.alt_en : media.alt_ru) ||
              "";
            img.src =
              asset?.path || "/api/guide/media/" + media.uploaded_media_id;
            content.append(img);
          }
        }
        if (article.related?.length) {
          const links = n("div", undefined, "article-links");
          content.append(n("h3", tr("Связанные материалы")), links);
          for (const v of article.related)
            links.append(b(v.title, () => openArticle(v.id)));
        }
      } catch (error) {
        if (token === articleToken && epoch === Session.epoch) {
          readerKey = "";
          content.append(
            n("p", error.message, "error"),
            b("Повторить", () =>
              openArticle(item.id, { force: true, remember: false }),
            ),
          );
        }
      }
    if (token !== articleToken || !pane.isConnected) return;
    if (top) nodes.reading.scrollTop = top;
  }
  async function searchCMS() {
    if (!query.trim() || !Session.signedIn) return;
    const task = searching.begin(),
      q = query,
      lang = I18n.language;
    let cursor = "",
      hits = [];
    try {
      do {
        const data = await api(
          "guide/catalog?lang=" +
            lang +
            "&q=" +
            encodeURIComponent(q) +
            "&cursor=" +
            cursor,
          undefined,
          task.signal,
        );
        if (!task.current() || q !== query || lang !== I18n.language) return;
        hits.push(...data.items.filter((v) => v.source === "article"));
        cursor = data.next_cursor;
      } while (cursor);
      searchHits = new Set(hits.map((v) => v.id));
      for (const item of hits) {
        if (!cms.some((v) => v.id === item.id)) cms.push(item);
      }
      drawList();
    } catch (error) {
      if (task.current() && error.name !== "AbortError")
        notify(error.message, "error");
    }
  }
  async function load() {
    if (loading || !Session.signedIn) return;
    loading = true;
    const task = requests.begin(),
      lang = I18n.language;
    try {
      const manifest = await api("guide/assets", undefined, task.signal);
      let cursor = "",
        items = [],
        rows = [],
        version;
      do {
        const data = await api(
          "guide/catalog?lang=" +
            lang +
            "&cursor=" +
            encodeURIComponent(cursor),
          undefined,
          task.signal,
        );
        if (!task.current() || lang !== I18n.language) return;
        items.push(...data.items.filter((v) => v.source === "article"));
        rows = data.categories;
        version = data.revision;
        cursor = data.next_cursor;
      } while (cursor);
      if (!task.current()) return;
      assets = Object.fromEntries(manifest.items.map((v) => [v.key, v]));
      cms = items;
      categoryRows = rows;
      const changed = revision !== version;
      revision = version;
      loadedAt = Date.now();
      drawList();
      if (changed || !readerKey)
        await openArticle(selected, { remember: false, force: true, reveal: !readerKey });
    } catch (error) {
      if (task.current()) notify(error.message, "error");
    } finally {
      if (task.current()) loading = false;
    }
  }
  async function renderGuide() {
    if (!Session.signedIn) return;
    account();
    layout();
    drawList();
    if (Date.now() - loadedAt > 15000) return load();
    if (!readerKey) return openArticle(selected, { remember: false });
  }
  function clear() {
    requests.invalidate();
    searching.invalidate();
    clearTimeout(searchTimer);
    searchHits = null;
    ++articleToken;
    loading = false;
    loadedAt = revision = 0;
    cms = [];
    categoryRows = [];
    assets = {};
    favorites.clear();
    recent = [];
    query = "";
    category = "";
    tab = "all";
    page = 1;
    selected = "game:resource:iron";
    owner = null;
    nodes = null;
    readerKey = indexKey = "";
    root.replaceChildren();
  }
  window.addEventListener("moduleopen", (e) => {
    if (e.detail === "guide") {
      loadedAt = 0;
    }
  });
  window.addEventListener("knowledgechanged", () => {
    loadedAt = 0;
    if (Modules.isOpen("guide")) renderGuide();
  });
  window.addEventListener("gamedata", () => {
    if (
      Modules.isOpen("guide") &&
      !document.body.classList.contains("planet-mode")
    )
      renderGuide();
  });
  window.addEventListener("languagechange", () => {
    if (!Session.signedIn) return;
    requests.invalidate();
    searching.invalidate();
    searchHits = null;
    loading = false;
    nodes = null;
    loadedAt = 0;
    readerKey = indexKey = "";
    if (Modules.isOpen("guide")) renderGuide();
  });
  return {
    renderGuide,
    clear,
    open(id) {
      account();
      layout();
      openArticle(id);
      Modules.open("guide");
      load();
    },
  };
}
