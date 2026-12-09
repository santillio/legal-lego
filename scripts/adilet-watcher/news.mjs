// Adilet Watcher: лента новостей для главной страницы сайта.
// Источники:
//  - сам робот: сверка цитат и редакций (status.json после check.mjs);
//  - adilet.zan.kz: новые акты (seen.json, копит collect.mjs);
//  - legalacts.egov.kz: проекты НПА на публичном обсуждении (страница /list, на казахском);
//  - quryltai.kz: законопроекты Курултая (страница /ru/all-bill и /kk/all-bill, открывается браузером);
//  - zakon.kz: только заголовки, даты и ссылки из карты новостей google-news-sitemap.xml.
// Текстов статей и проектов робот не копирует. Пишет <папка-состояния>/feed.json; сайт читает его из ветки состояния.
// Запуск: node scripts/adilet-watcher/news.mjs <папка-состояния> [папка-с-status.json]
import { loadProject, readJson, writeJson, P } from "./project.mjs";
import { tidyTitle, match, parseBills, billUrl, parseLegalacts, centralBody, parseZakon, pressPick, astana, mergeFeed } from "./news-lib.mjs";

const STATE = process.argv[2] || "watcher-state";
const OUT = process.argv[3] || "watcher-out";
const UA = "legal-lego-adilet-watcher/1.0 (+https://github.com/santillio/legal-lego)";
const now = new Date().toISOString();
const today = astana(now);
const feedFile = `${STATE}/feed.json`;
const prev = readJson(feedFile, { items: [] });
const registry = readJson(P("src/core/registry.json"), { docs: [] });
const branchesOf = (docs) => [...new Set(docs.flatMap((d) => registry.docs.find((x) => x.id === d)?.branches || []))];
const items = [];
const sources = {};
const note = (name, n, err) => { sources[name] = err ? { ok: false, error: String(err).slice(0, 200), at: now } : { ok: true, count: n, at: now }; console.log(`${name}: ${err ? "ОШИБКА " + err : n}`); };

async function get(url, as = "text") {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": UA, "accept-language": "ru,kk;q=0.8" }, signal: AbortSignal.timeout(45000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return as === "json" ? r.json() : r.text();
    } catch (e) {
      if (i >= 3) throw e;
      await new Promise((r) => setTimeout(r, 4000 * i));
    }
  }
}

// ---------- 1. Сам робот ----------
try {
  const { NORMS, docsByNorm } = await loadProject();
  const st = readJson(`${OUT}/status.json`, null) || readJson(`${STATE}/status.json`, {});
  let n = 0;
  for (const x of st.news || []) {
    const docs = [...new Set((x.norms || []).flatMap((id) => docsByNorm[id] || []))];
    items.push({ ...x, src: "watcher", docs, branches: branchesOf(docs), norms: (x.norms || []).filter((id) => NORMS[id]) });
    n++;
  }
  for (const e of st.events || []) {
    if (!e.ngr) continue;
    const { branches, docs } = match(e.title);
    items.push({ id: `watch:${e.kind}:${e.ngr}:${e.rev || e.date}`, kind: e.kind === "lost" ? "lost" : "revision", date: e.date, src: "adilet", title: e.title, rev: e.rev, url: `https://adilet.zan.kz/rus/docs/${e.ngr}`, docs, branches });
    n++;
  }
  note("watcher", n);
} catch (e) { note("watcher", 0, e.message); }

// ---------- 2. Новые акты adilet ----------
try {
  const seen = readJson(`${STATE}/seen.json`, { acts: {} });
  let n = 0;
  for (const [ngr, a] of Object.entries(seen.acts || {})) {
    if (a.cat === "G") continue; // решения акиматов и маслихатов — местные
    const { branches, docs } = match(a.title);
    const t = astana(a.firstSeen);
    items.push({ id: `act:${ngr}`, kind: "act", date: t.day, src: "adilet", title: tidyTitle(a.title), titleKk: a.titleKk && tidyTitle(a.titleKk), name: a.name, type: a.type, adopted: a.adopted, url: `https://adilet.zan.kz/rus/docs/${ngr}`, docs, branches });
    n++;
  }
  note("adilet", n);
} catch (e) { note("adilet", 0, e.message); }

// ---------- 3. Проекты НПА: legalacts.egov.kz ----------
try {
  const all = [];
  for (const page of [1, 2, 3]) {
    const html = await get(`https://legalacts.egov.kz/list${page > 1 ? `?page=${page}` : ""}`);
    const got = parseLegalacts(html);
    all.push(...got);
    if (!got.length) break;
    await new Promise((r) => setTimeout(r, 2000));
  }
  const central = all.filter((x) => centralBody(x.org));
  for (const x of central) {
    const { branches, docs } = match(x.title);
    items.push({ id: `draft:${x.id}`, kind: "draft", date: x.created || today.day, src: "legalacts", titleKk: x.title, tlang: "kk", org: x.org, type: x.type, until: x.until, url: x.url, docs, branches });
  }
  note("legalacts", central.length);
} catch (e) { note("legalacts", 0, e.message); }

// ---------- 4. Законопроекты Курултая ----------
try {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  const page = await browser.newPage({ userAgent: UA });
  // Список законопроектов — таблица на /<язык>/all-bill (строки без ссылок); ссылки на карточки есть
  // у свежих законопроектов на главной Курултая: сопоставляем их по названию.
  const open = async (url) => { await page.goto(url, { waitUntil: "networkidle", timeout: 90000 }); await page.waitForTimeout(1500); };
  const read = async (lang) => {
    await open(`https://quryltai.kz/${lang}/all-bill`);
    const rows = await page.evaluate(() => [...document.querySelectorAll("tr")].map((tr) => [...tr.querySelectorAll("td")].map((td) => td.innerText.replace(/\s+/g, " ").trim())).filter((c) => c.length >= 4));
    await open(`https://quryltai.kz/${lang}/home`);
    const links = await page.evaluate(() => {
      const by = {};
      for (const a of document.querySelectorAll('a[href*="/all-bill/"]')) {
        const m = a.getAttribute("href").match(/\/all-bill\/(\d+)\/?$/);
        if (m) (by[a.href] ??= []).push(a.innerText.replace(/\s+/g, " ").trim());
      }
      return by;
    });
    return { rows: parseBills(rows), links };
  };
  const ru = await read("ru");
  let kk = { rows: [], links: {} };
  try { kk = await read("kk"); } catch {}
  await browser.close();
  const hadBills = (prev.items || []).some((x) => x.kind === "bill");
  const old = astana(new Date(Date.now() - 45 * 864e5).toISOString()).day;
  let n = 0;
  for (const b of ru.rows) {
    if (/^Законопроект \d+$/.test(b.title)) continue; // заглушки без названия
    const url = billUrl(ru.links, b.title) || "https://quryltai.kz/ru/all-bill";
    const k = kk.rows.find((x) => x.no === b.no);
    const fresh = /рассмотрени/i.test(b.status);
    // Новый законопроект — запись с датой регистрации; смена статуса («Принято», «Подписано Президентом») — новая запись в день, когда робот её увидел.
    if (!fresh && !hadBills && b.date < old) continue;
    const { branches, docs } = match(b.title);
    const key = `${b.date}:${b.title.slice(0, 60)}`;
    items.push({ id: fresh ? `bill:${key}` : `bill:${key}:${b.status}`, kind: "bill", date: fresh || !hadBills ? b.date : today.day, src: "quryltai", title: b.title, titleKk: k?.title, status: b.status, statusKk: k?.status, url, docs, branches });
    n++;
  }
  note("quryltai", n);
} catch (e) { note("quryltai", 0, e.message); }

// ---------- 5. Пресса: zakon.kz, только заголовки ----------
try {
  const xml = await get("https://www.zakon.kz/google-news-sitemap.xml");
  const picked = parseZakon(xml).filter(pressPick);
  for (const p of picked) {
    const t = astana(p.date);
    const { branches, docs } = match(p.title);
    items.push({ id: `press:zakon:${p.id}`, kind: "press", date: t.day, time: t.time, src: "zakon", title: p.title, url: p.url, docs, branches });
  }
  note("zakon", picked.length);
} catch (e) { note("zakon", 0, e.message); }

const feed = mergeFeed(prev, items.filter((x) => x.date), now);
feed.sources = { ...(prev.sources || {}), ...sources };
writeJson(feedFile, feed);
// Сайт запрашивает feed.json, только когда в status.json стоит feed: true (иначе браузер пишет в консоль 404).
for (const f of [`${OUT}/status.json`, `${STATE}/status.json`]) { const st = readJson(f, null); if (st && !st.feed) writeJson(f, { ...st, feed: true }); }
console.log(`лента: ${feed.items.length} записей, новых в этом запуске: ${items.length}`);
