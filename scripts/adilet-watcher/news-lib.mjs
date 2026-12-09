// Лента новостей на главной: разбор источников и привязка к шаблонам.
// Чистые функции без сети: их проверяют тесты (tests/news.test.ts), а сеть — в news.mjs.

/** Тема → отрасли каталога и документы, которых она касается (первые — самые близкие). */
export const RULES = [
  [/трудов|работодател|работник|заработн|рабоч(ей|ую) сил|занятост|увольнен|отпуск|еңбек|жұмыс беруш|жұмыс күш|жұмыскер/i, ["labor"], ["claims-17", "corporate-07", "civil-04", "applications-12", "corporate-08", "notices-08", "notices-09", "applications-13"]],
  [/аренд|наём|найм|жалға/i, ["realty", "civil"], ["contracts-06", "claims-05", "notices-07", "contracts-07"]],
  [/акционер|акционерн/i, ["corp"], ["requests-07", "corporate-04"]],
  [/товариществ|ограниченной ответственност|\bТОО\b|участник(а|ов) ТОО/i, ["corp"], ["corporate-01", "requests-06", "notices-11", "corporate-05"]],
  [/регистрац\S* юридическ|юридическ\S* лиц\S* .*регистрац|ликвидац/i, ["corp", "admin"], ["applications-03", "applications-04", "notices-13"]],
  [/займ|заём|заем|микрофинанс|\bМФО\b|кредит(?!ор)|коллектор/i, ["finance"], ["contracts-08", "claims-06", "claims-09"]],
  [/банк(?!рот)|финансов\S* рын|АРРФР|омбудсман/i, ["finance"], ["claims-09", "complaints-10", "claims-10"]],
  [/страхов|сақтандыр/i, ["finance"], ["claims-11"]],
  [/потребител|тұтынушы/i, ["consumer"], ["claims-07", "claims-08", "applications-14", "civil-03"]],
  [/брак|супруг|алимент|семейн|неке|отбасы|ерлі-зайып/i, ["family"], ["civil-05", "civil-06", "corporate-11", "corporate-10"]],
  [/наследств|наследник|мұрагер|мұраны|мұра қабылда/i, ["inherit"], ["applications-07", "civil-10"]],
  [/нотари|нотариат/i, ["notary"], ["applications-07", "applications-08", "complaints-09"]],
  [/исполнительн\S* производств|судебн\S* исполнител|исполнительн\S* надпис/i, ["enf"], ["criminal-08", "complaints-07", "criminal-09", "applications-08"]],
  [/банкрот|платежеспособност|төлем қабілетт/i, ["bankr"], ["applications-09", "applications-10", "civil-21", "civil-22"]],
  [/персональн\S* данн|биометри|дербес деректер/i, ["data"], ["requests-04", "complaints-11"]],
  [/доступ\S* к информаци|информационн\S* запрос/i, ["data", "admin"], ["requests-01"]],
  [/административн\S* правонарушен|КоАП|штраф/i, ["admin"], ["complaints-03"]],
  [/административн\S* процедур|АППК|государственн\S* услуг|госуслуг|обращени\S* (физических|граждан)/i, ["admin"], ["applications-01", "applications-16", "complaints-01", "complaints-06"]],
  [/проверк\S* .*предпринимат|предпринимательск/i, ["admin"], ["complaints-04", "notices-14"]],
  [/лиценз|разрешени\S* и уведомлени|уведомлени\S* порядк/i, ["admin"], ["applications-16", "notices-14"]],
  [/налог|салық/i, ["tax"], ["complaints-02"]],
  [/закуп|сатып алу/i, ["procure"], ["complaints-05"]],
  [/гражданск\S* процесс|гражданск\S* процессуальн|судопроизводств|\bГПК\b/i, ["proc"], ["civil-01", "civil-17", "civil-19", "civil-11"]],
  [/медиаци/i, ["adr"], ["claims-15", "contracts-14", "civil-16"]],
  [/арбитраж/i, ["adr"], ["civil-24", "contracts-15"]],
  [/уголовн|\bУПК\b|следств|қылмыст/i, ["crim"], ["criminal-01", "criminal-02", "criminal-05"]],
  [/адвокат|юридическ\S* помощ|юридическ\S* консульт/i, ["rep"], ["requests-02", "contracts-13", "poa-08"]],
  [/доверенност/i, ["rep"], ["poa-01", "poa-02"]],
  [/земел|земл[яиюе]/i, ["realty"], ["applications-06"]],
  [/недвижим|жилищ|жил(ого|ые|ых) помещени/i, ["realty"], ["applications-05", "contracts-02", "contracts-07"]],
  [/перевоз|перевозчик/i, ["transport"], ["claims-12"]],
  [/авторск|интеллектуальн|товарн\S* знак/i, ["ip"], ["claims-13", "contracts-12"]],
  [/гражданск\S* кодекс|гражданск\S* законодательств/i, ["civil"], ["claims-01", "contracts-03", "contracts-04"]],
];

/** Ратификации, бюджетные трансферты, местные решения: шаблонов не касаются, даже если в названии есть «уголовные дела». */
const NOT_OURS = /^«?\s*О ратификации|ратификациялау туралы|туристическ|туристік жарна|целевых трансфертов|приграничн/i;

/** Отрасли и документы для заголовка. docs — по порядку близости, без повторов. */
export function match(title) {
  const t = String(title || "");
  if (NOT_OURS.test(t)) return { branches: [], docs: [] };
  const branches = new Set(), docs = new Set();
  for (const [re, bs, ds] of RULES) if (re.test(t)) { bs.forEach((b) => branches.add(b)); ds.forEach((d) => docs.add(d)); }
  return { branches: [...branches], docs: [...docs] };
}

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", laquo: "«", raquo: "»", nbsp: " ", mdash: "—", ndash: "–" };
export const decode = (s) => String(s).replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m));
export const clean = (s) => decode(String(s).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
/** 24/12/2026 или 24.12.2026 → 2026-12-24 */
export const isoDay = (s) => { const m = String(s || "").match(/(\d{2})[./](\d{2})[./](\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };

/**
 * legalacts.egov.kz/list — проекты НПА на публичном обсуждении (страница на казахском: переключатель языка
 * у портала в разделе /application, который robots.txt закрывает). Берём название, вид, орган, даты и ссылку.
 */
export function parseLegalacts(html) {
  const out = [];
  for (const block of String(html).split('<div class="contentlist">').slice(1)) {
    const a = block.match(/<h3>\s*<a href="(\/npa\/view\?id=(\d+))">([\s\S]*?)<\/a>/);
    if (!a) continue;
    const info = (k) => { const m = block.match(new RegExp(`<strong>\\s*${k}:?\\s*</strong>([\\s\\S]*?)<br`)); return m ? clean(m[1]) : ""; };
    const org = block.match(/<span class="icon2"><\/span>([^<]*)/);
    out.push({
      id: a[2],
      title: clean(a[3]).replace(/\.$/, ""),
      url: "https://legalacts.egov.kz" + a[1],
      status: info("Статус"),
      type: info("НҚА түрі") || info("Вид НПА"),
      created: isoDay(info("Құру күні") || info("Дата создания")),
      until: isoDay(info("Қоғамдық талқылаудың мерзімі") || info("Срок публичного обсуждения")),
      org: org ? clean(org[1]) : "",
    });
  }
  return out;
}

/** Проекты районных и областных маслихатов и акиматов в ленту не берём: они не про наши шаблоны. */
export const centralBody = (org) => !/аудан|облыс|қала(лық|сы)|мәслихат|әкімдік|әкімі|район|област|город|маслихат|акимат/i.test(org || "") || /министр/i.test(org || "");

/** zakon.kz google-news-sitemap: заголовок, дата, ссылка. Текст статей не берём. */
export function parseZakon(xml) {
  const out = [];
  for (const m of String(xml).matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const u = m[1];
    const loc = u.match(/<loc>([^<]+)<\/loc>/)?.[1];
    const title = u.match(/<news:title>([\s\S]*?)<\/news:title>/)?.[1];
    const date = u.match(/<news:publication_date>([^<]+)<\/news:publication_date>/)?.[1];
    if (!loc || !title) continue;
    const section = loc.match(/zakon\.kz\/([^/]+)\//)?.[1] || "";
    const id = loc.match(/\/(\d+)-/)?.[1] || loc;
    out.push({ id, url: loc.trim(), title: clean(title.replace(/^<!\[CDATA\[|\]\]>$/g, "")), date, section });
  }
  return out;
}

const PRESS_SKIP = /^(sport|kultura|mir|turizm|nauka|sobytiia|sovety|stati|press-relizy|avto|tehnologii|zdorove)/;
const PRESS_LAW = /правил|закон|кодекс|поправк|изменени[яй] в|хотят изменить|изменят|планиру|предлага|ужесточ|станут .*регулир|будут .*(регулир|наказ|штраф|использ)|утвердил|утвержд|квот|маркировк|вступ(ает|ят) в силу|с 1 января|обязательн|штраф|налог|пошлин|\bМРП\b|пособи|пенси|аренд\S* (гос|имущ|площад)|приватиз|госимущ|лиценз|запрет/i;
/** Из прессы — только правовые новости: рубрика «Право» целиком, из «Общества» и «Экономики» — по словам. */
export const pressPick = (p) => !PRESS_SKIP.test(p.section) && (p.section === "pravo" || PRESS_LAW.test(p.title));

/** Время по Астане (UTC+5). */
export function astana(iso) {
  const d = new Date(new Date(iso).getTime() + 5 * 3600e3);
  if (isNaN(d)) return { day: null, time: null };
  const s = d.toISOString();
  return { day: s.slice(0, 10), time: s.slice(11, 16) };
}

/**
 * Сливает новые записи с лентой: одна запись на id (новая заменяет старую, но дата первого появления остаётся),
 * хранит 90 (девяносто) дней и не больше 400 (четырёхсот) записей.
 */
export function mergeFeed(prev, fresh, now = new Date().toISOString()) {
  const by = new Map((prev?.items || []).map((x) => [x.id, x]));
  for (const x of fresh) {
    const old = by.get(x.id);
    by.set(x.id, old ? { ...old, ...x, date: old.date, time: old.time ?? x.time } : x);
  }
  const cut = astana(new Date(new Date(now).getTime() - 90 * 864e5).toISOString()).day;
  const items = [...by.values()]
    .filter((x) => x.date >= cut)
    .sort((a, b) => (b.date + (b.time || "")).localeCompare(a.date + (a.time || "")) || String(a.id).localeCompare(String(b.id)))
    .slice(0, 400);
  return { ...(prev || {}), updatedAt: now, items };
}

/** Строки таблицы законопроектов Курултая: [№, дата регистрации, название, статус]. */
export function parseBills(rows) {
  const out = [];
  for (const c of rows) {
    const i = c.findIndex((x) => /^\d{2}\.\d{2}\.\d{4}$/.test(x));
    if (i < 0 || !c[i + 1]) continue;
    out.push({ no: c[0].replace(/\D/g, ""), date: isoDay(c[i]), title: c[i + 1], status: c.slice(i + 2).filter(Boolean).pop() || "" });
  }
  return out;
}

/** Ссылка на карточку законопроекта по названию (с главной Курултая). */
export function billUrl(links, title) {
  const key = String(title).slice(0, 50).toLowerCase();
  for (const [url, texts] of Object.entries(links || {})) if (texts.some((t) => t.toLowerCase().slice(0, 50) === key)) return url;
  return null;
}

/** Название КАПСОМ (так adilet отдаёт некоторые кодексы) → обычное: «О здоровье народа и системе здравоохранения». */
export function tidyTitle(t) {
  const s = String(t || "").trim();
  const letters = s.replace(/[^A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]/g, "");
  if (!letters || letters !== letters.toUpperCase()) return s;
  const low = s.toLowerCase();
  return (low.charAt(0).toUpperCase() + low.slice(1)).replace(/республики казахстан/g, "Республики Казахстан").replace(/қазақстан республикасы/gi, "Қазақстан Республикасы").replace(/(^|[\s«"(])казахстан/g, "$1Казахстан");
}
