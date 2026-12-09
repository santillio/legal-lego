import { describe, expect, it } from "vitest";
// @ts-expect-error — модуль робота на чистом JS
import { match, parseLegalacts, centralBody, parseZakon, pressPick, mergeFeed, parseBills, billUrl, tidyTitle, astana } from "../scripts/adilet-watcher/news-lib.mjs";
import registry from "../src/core/registry.json";
import { bundledFeed, mergeFeeds, titleOf, dayParts, LABEL, RUBRICS, type FeedItem } from "../src/core/feed";

const DOCS = new Set(registry.docs.map((d) => d.id));
const BRANCHES = new Set(registry.branches.map((b) => b.id));

describe("лента: разбор источников (робот)", () => {
  it("привязывает новости к шаблонам и отраслям, в том числе по-казахски", () => {
    expect(match("О внесении изменений в некоторые законы по вопросам совершенствования трудового законодательства").branches).toContain("labor");
    expect(match("шетелдік жұмыс күшін тартуға 2027 жылға арналған квотаны белгілеу туралы").docs).toContain("corporate-07");
    expect(match("Больше зарабатывать на аренде государственных площадей").docs[0]).toBe("contracts-06");
    expect(match("О ратификации Договора с Ираном о правовой помощи по уголовным делам").docs).toEqual([]);
    expect(match("Курсы валют на 9 декабря")).toEqual({ branches: [], docs: [] });
  });
  it("в правилах только существующие документы и отрасли", async () => {
    // @ts-expect-error — модуль робота на чистом JS
    const { RULES } = await import("../scripts/adilet-watcher/news-lib.mjs");
    for (const [, bs, ds] of RULES as [RegExp, string[], string[]][]) {
      for (const b of bs) expect(BRANCHES.has(b), b).toBe(true);
      for (const d of ds) expect(DOCS.has(d), d).toBe(true);
    }
  });
  it("legalacts: название, орган, сроки обсуждения", () => {
    const html = `<div class="contentlist"><h3><a href="/npa/view?id=15959876">&laquo;Квота на 2027 жылға&raquo; бұйрығы жобасы.</a></h3>
      <div class="info"><strong> Статус:</strong> Жария талқылауда<br /><strong>НҚА түрі:</strong>
      Бұйрық
      <br /><strong>Құру күні:</strong> 08/12/2026 <br /><strong>Қоғамдық талқылаудың мерзімі:</strong> 24/12/2026<br /></div>
      <div class="tags"><span class="icon1"></span>0 <span class="icon2"></span>ҚР Еңбек және халықты әлеуметтік қорғау министрлігі <span class="likeSpan"></span></div></div>`;
    const [x] = parseLegalacts(html);
    expect(x).toMatchObject({ id: "15959876", title: "«Квота на 2027 жылға» бұйрығы жобасы", url: "https://legalacts.egov.kz/npa/view?id=15959876", type: "Бұйрық", created: "2026-12-08", until: "2026-12-24", org: "ҚР Еңбек және халықты әлеуметтік қорғау министрлігі" });
    expect(centralBody(x.org)).toBe(true);
    expect(centralBody("Ақтөбе облысы Темір аудандық мәслихаты")).toBe(false);
  });
  it("zakon.kz: только заголовок, дата и ссылка; из прессы — правовые новости", () => {
    const xml = `<urlset><url><loc>https://www.zakon.kz/pravo/6541500-kvota.html</loc><news:news><news:publication_date>2026-12-09T04:31:00Z</news:publication_date><news:title>Какую квоту установят в 2027 году</news:title></news:news></url>
      <url><loc>https://www.zakon.kz/sport/6541501-gol.html</loc><news:news><news:publication_date>2026-12-09T05:00:00Z</news:publication_date><news:title>Новые правила в футболе</news:title></news:news></url>
      <url><loc>https://www.zakon.kz/obshestvo/6541502-x.html</loc><news:news><news:publication_date>2026-12-09T05:00:00Z</news:publication_date><news:title>Снегопады накроют девять регионов</news:title></news:news></url>
      <url><loc>https://www.zakon.kz/obshestvo/6541503-y.html</loc><news:news><news:publication_date>2026-12-09T05:00:00Z</news:publication_date><news:title>Деятельность СПК станут жестче регулировать</news:title></news:news></url></urlset>`;
    const all = parseZakon(xml);
    expect(all[0]).toMatchObject({ id: "6541500", section: "pravo", title: "Какую квоту установят в 2027 году" });
    expect(all.filter(pressPick).map((p: { id: string }) => p.id)).toEqual(["6541500", "6541503"]);
    expect(astana(all[0].date)).toEqual({ day: "2026-12-09", time: "09:31" });
  });
  it("Курултай: строки таблицы и ссылка с главной по названию", () => {
    const rows = parseBills([["66.", "07.12.2026", "О внесении изменений по вопросам трудового законодательства", "На рассмотрении"], ["заголовок"]]);
    expect(rows).toEqual([{ no: "66", date: "2026-12-07", title: "О внесении изменений по вопросам трудового законодательства", status: "На рассмотрении" }]);
    expect(billUrl({ "https://quryltai.kz/ru/all-bill/84": ["2.", "07.12.2026", "О внесении изменений по вопросам трудового законодательства"] }, rows[0].title)).toBe("https://quryltai.kz/ru/all-bill/84");
  });
  it("названия капсом приводятся к обычному виду", () => {
    expect(tidyTitle("СОЦИАЛЬНЫЙ КОДЕКС РЕСПУБЛИКИ КАЗАХСТАН")).toBe("Социальный кодекс Республики Казахстан");
    expect(tidyTitle("Водный кодекс Республики Казахстан")).toBe("Водный кодекс Республики Казахстан");
  });
  it("слияние ленты: одна запись на id, дата первого появления сохраняется, старше 90 дней — удаляется", () => {
    const prev = { items: [{ id: "a", kind: "bill", date: "2026-12-01", status: "На рассмотрении" }, { id: "old", kind: "act", date: "2026-08-01" }] };
    const f = mergeFeed(prev, [{ id: "a", kind: "bill", date: "2026-12-09", status: "Принято" }, { id: "b", kind: "press", date: "2026-12-09", time: "10:00" }], "2026-12-09T05:00:00Z");
    expect(f.items.map((x: { id: string }) => x.id)).toEqual(["b", "a"]);
    expect(f.items[1]).toMatchObject({ date: "2026-12-01", status: "Принято" });
  });
});

describe("лента на сайте", () => {
  const feed = bundledFeed();
  it("снимок ленты в сборке: записи корректны, документы и отрасли существуют", () => {
    expect(feed.items.length).toBeGreaterThan(10);
    for (const x of feed.items) {
      expect(x.date, x.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(LABEL[x.kind], x.id).toBeDefined();
      for (const d of x.docs) expect(DOCS.has(d), `${x.id}: ${d}`).toBe(true);
      for (const b of x.branches) expect(BRANCHES.has(b), `${x.id}: ${b}`).toBe(true);
      for (const lang of ["ru", "kk"] as const) expect(titleOf(x, lang).text, `${x.id} ${lang}`).not.toBe("");
      if (x.url) expect(x.url).toMatch(/^https:\/\/(adilet\.zan\.kz|legalacts\.egov\.kz|quryltai\.kz|www\.zakon\.kz)\//);
    }
    expect(RUBRICS.flatMap((r) => r.kinds).sort()).toEqual(Object.keys(LABEL).sort());
  });
  it("события робота: заголовок из реестра норм на обоих языках", () => {
    const x: FeedItem = { id: "t", kind: "fix", date: "2026-12-09", norms: ["gk299", "gk370"], docs: [], branches: [] };
    expect(titleOf(x, "ru").text).toBe("Гражданский кодекс РК, статьи 299 и 370: цитаты уточнены");
    expect(titleOf(x, "kk").text).toMatch(/299 және 370-баптар: дәйексөздер нақтыланды$/);
  });
  it("свежая лента из сети заменяет записи снимка и не ломается на мусоре", () => {
    const one = feed.items[0];
    const m = mergeFeeds(feed, { updatedAt: "2099-01-01T00:00:00Z", items: [{ ...one, title: "новое" }, { id: "x" } as FeedItem, null as unknown as FeedItem] });
    expect(m.items.find((x) => x.id === one.id)?.title).toBe("новое");
    expect(m.items.some((x) => x.id === "x")).toBe(false);
    expect(m.updatedAt).toBe("2099-01-01T00:00:00Z");
  });
  it("даты по-русски и по-казахски", () => {
    expect(dayParts("2026-12-09", "ru")).toEqual({ day: "9 декабря", weekday: "среда", year: "2026" });
    expect(dayParts("2026-12-09", "kk")).toEqual({ day: "9 желтоқсан", weekday: "сәрсенбі", year: "2026" });
  });
});
