import { Session, RequestScope } from "../../core/session.js";
import { I18n } from "../../core/i18n.js";
import { Preferences } from "../../core/preferences.js";
import { api } from "../../core/api.js";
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
      hero = n("div", undefined, "c-hero"),
      top = n("div", undefined, "c-hero-top"),
      count = n("small", undefined, "tiny-caption"),
      searchWrap = n("div", undefined, "c-big-search"),
      search = n("input"),
      tabs = n("div", undefined, "c-tabs"),
      main = n("div", undefined, "c-main"),
      catalogue = n("aside", undefined, "guide-catalogue"),
      index = n("div", undefined, "c-index guide-scroll"),
      pages = n("nav", undefined, "guide-pages"),
      reading = n("div", undefined, "c-reading guide-scroll"),
      chips = n("div", undefined, "c-category-chips"),
      list = n("div");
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
    top.append(n("strong", tr("База знаний пилота")), count);
    const searchIcon = n("span", "⌕");
    searchIcon.setAttribute("aria-hidden", "true");
    searchWrap.append(searchIcon, search);
    hero.append(top, searchWrap);
    for (const [value, title] of [
      ["all", "Все темы"],
      ["favorites", "Избранное"],
      ["recent", "Недавние"],
    ]) {
      const button = b(title, () => {
        if (value === tab) return;
        tab = value;
        resetPage();
      });
      button.dataset.tab = value;
      tabs.append(button);
    }
    index.append(chips, list);
    catalogue.append(index, pages);
    pages.setAttribute("aria-label", tr("Страницы тем"));
    main.append(catalogue, reading);
    body.append(hero, tabs, main);
    root.replaceChildren(body);
    nodes = { body, count, search, tabs, index, reading, chips, list, pages, articlePages: null };
    indexKey = readerKey = "";
  }
  function filtered(catalogue = all()) {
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
    nodes.index.scrollTop = 0;
    drawList();
  }
  function drawList({ reveal = false } = {}) {
    if (!nodes) return;
    const catalogue = all(),
      categoryOptions = [...new Set(catalogue.map((v) => v.category_id))]
        .map((id) => [id, categoryTitle(id)]);
    if (category && !categoryOptions.some(([id]) => id === category)) {
      category = "";
      page = 1;
    }
    const list = filtered(catalogue),
      pages = Math.max(1, Math.ceil(list.length / topicsPerPage)),
      previousPage = page,
      selectedIndex = reveal ? list.findIndex((v) => v.id === selected) : -1;
    page = selectedIndex < 0
      ? Math.min(page, pages)
      : Math.floor(selectedIndex / topicsPerPage) + 1;
    const offset = (page - 1) * topicsPerPage,
      visible = list.slice(offset, offset + topicsPerPage),
      key = JSON.stringify([
        visible,
        categoryOptions,
        tab,
        I18n.language,
      ]);
    nodes.count.textContent = tr("Всего {count}", { count: list.length });
    for (const t of nodes.tabs.children) {
      t.classList.toggle("active", t.dataset.tab === tab);
      t.setAttribute("aria-pressed", String(t.dataset.tab === tab));
    }
    const chipsKey = JSON.stringify(categoryOptions);
    if (nodes.chips.dataset.options !== chipsKey) {
      nodes.chips.dataset.options = chipsKey;
      nodes.chips.replaceChildren(...[["", "Все темы"], ...categoryOptions].map(([id, title]) => {
        const button = b(title, () => {
          if (id === category) return;
          category = id;
          resetPage();
        });
        button.className = "g-chip";
        button.dataset.category = id;
        return button;
      }));
    }
    for (const chip of nodes.chips.children) {
      const active = chip.dataset.category === category;
      chip.classList.toggle("active", active);
      chip.setAttribute("aria-pressed", String(active));
    }
    if (indexKey !== key) {
      indexKey = key;
      const scroll = nodes.index.scrollTop;
      nodes.list.replaceChildren(
        ...visible.map((item) => {
          const button = b("", () => openArticle(item.id));
          button.className = "result-row";
          button.dataset.article = item.id;
          const text = n("span");
          text.append(
            n("strong", item.title),
            n("small", item.summary || categoryTitle(item.category_id)),
          );
          const icon = n("span", item.source === "game" ? "◆" : "◇", "result-code");
          icon.setAttribute("aria-hidden", "true");
          button.append(
            icon,
            text,
            n("span", categoryTitle(item.category_id), "result-meta"),
          );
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
      nodes.index.scrollTop = previousPage === page ? scroll : 0;
    }
    for (const row of nodes.list.querySelectorAll(".result-row")) {
      const active = row.dataset.article === selected;
      row.classList.toggle("active", active);
      row.setAttribute("aria-pressed", String(active));
    }
    drawTopicPages(pages);
    drawArticlePages(list);
  }
  function drawTopicPages(pages) {
    const key = page + "/" + pages;
    if (nodes.pages.dataset.pages === key) return;
    nodes.pages.dataset.pages = key;
    nodes.pages.hidden = pages === 1;
    nodes.pages.replaceChildren();
    if (pages === 1) return;
    const controls = pager({
      page,
      pages,
      label: tr("Страница {page} из {pages}", { page, pages }),
      change(next) {
        const direction = next > page ? "lastElementChild" : "firstElementChild";
        page = next;
        nodes.index.scrollTop = 0;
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
  function drawArticlePages(list) {
    const navigation = nodes.articlePages;
    if (!navigation) return;
    const at = list.findIndex((v) => v.id === selected);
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
    selected = canonical(id);
    const item = all().find((v) => v.id === selected);
    const epoch = Session.epoch;
    if (remember && item) {
      recent = [selected, ...recent.filter((v) => v !== selected)].slice(0, 50);
      save();
    }
    drawList({ reveal });
    if (!item) {
      ++articleToken;
      readerKey = "";
      nodes.articlePages = null;
      nodes.reading.replaceChildren(n("p", tr("Материал недоступен")));
      return;
    }
    const key = JSON.stringify([item, I18n.language, favorites.has(selected)]);
    if (readerKey === key && !force) return;
    readerKey = key;
    const token = ++articleToken;
    nodes.articlePages = null;
    const top = nodes.reading.scrollTop;
    const pane = n("article", undefined, "article-pane"),
      line = n("div", undefined, "article-topline"),
      actions = n("div", undefined, "article-actions");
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
        drawList();
        openArticle(item.id, { remember: false, force: true });
      },
    );
    fav.classList.toggle("saved", favorites.has(selected));
    fav.setAttribute("aria-pressed", String(favorites.has(selected)));
    actions.append(fav);
    pane.append(
      line,
      n("h2", item.title, "guide-title"),
      n("p", item.summary || "", "guide-summary"),
      actions,
    );
    nodes.reading.replaceChildren(pane);
    nodes.reading.scrollTop = top;
    if (item.source === "game")
      renderGameArticle(pane, item, {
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
          pane.append(
            n(
              "p",
              tr("Перевод отсутствует: показана русская публикация"),
              "guide-fallback",
            ),
          );
        renderBlocks(pane, article.blocks, { open: openArticle, assets });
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
            pane.append(n("p", tr("Ресурс недоступен"), "muted"));
            continue;
          }
          if (
            inlineTargets.has("builtin:" + media.builtin_asset_key) ||
            inlineTargets.has("media:" + media.uploaded_media_id)
          )
            continue;
          const asset = media.asset;
          if (asset && media.role === "hologram")
            pane.append(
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
            pane.append(img);
          }
        }
        if (article.related?.length) {
          const links = n("div", undefined, "article-links");
          pane.append(n("h3", tr("Связанные материалы")), links);
          for (const v of article.related)
            links.append(b(v.title, () => openArticle(v.id)));
        }
      } catch (error) {
        if (token === articleToken && epoch === Session.epoch) {
          readerKey = "";
          pane.append(
            n("p", error.message, "error"),
            b("Повторить", () =>
              openArticle(item.id, { force: true, remember: false }),
            ),
          );
        }
      }
    if (token !== articleToken || !pane.isConnected) return;
    const pagination = n("div", undefined, "reader-pagination");
    pane.append(pagination);
    nodes.articlePages = pagination;
    drawArticlePages(filtered());
    nodes.reading.scrollTop = top;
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
