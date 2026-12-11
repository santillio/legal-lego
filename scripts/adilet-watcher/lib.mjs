// Adilet Watcher: общие функции — запросы к adilet.zan.kz, разбор текста акта на статьи, сверка цитат.
import { createHash } from "node:crypto";

export const BASE = "https://adilet.zan.kz";
const UA = "legal-lego-adilet-watcher/1.0 (+https://github.com/santillio/legal-lego)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let browserCtx = null;
/** Запасной путь: если adilet отдаёт не JSON (защита, капча), запрос идёт из настоящего браузера. */
async function viaBrowser(url) {
  if (!browserCtx) {
    const { chromium } = await import("playwright");
    const browser = await chromium.launch();
    const page = await browser.newPage({ locale: "ru-RU" });
    await page.goto(BASE + "/rus", { waitUntil: "domcontentloaded", timeout: 90000 });
    browserCtx = { browser, page };
  }
  return browserCtx.page.evaluate(async (u) => {
    const r = await fetch(u, { headers: { accept: "application/json" } });
    return { status: r.status, text: await r.text() };
  }, url);
}
export async function closeBrowser() {
  if (browserCtx) await browserCtx.browser.close();
  browserCtx = null;
}

/** Сетевая ошибка: adilet не ответил вовсе (DNS, обрыв, таймаут), а не вернул ошибку HTTP. */
export class NetworkError extends Error {}

/** Текст сетевой ошибки с настоящей причиной: fetch пишет только «fetch failed», код (ECONNRESET, ETIMEDOUT…) лежит в cause. */
export function netReason(e) {
  const c = e?.cause;
  const code = c?.code || c?.name || e?.name;
  const msg = c?.message && c.message !== e.message ? c.message : "";
  return [e?.message, code && code !== "Error" ? code : "", msg].filter(Boolean).join(" · ");
}

/** GET JSON с повторами. Пауза между запросами — чтобы не нагружать adilet.
 *  Если adilet не отвечает по сети ни разу — бросает NetworkError (сайт лежит или недоступен с GitHub). */
export async function getJson(path, { tries = 5, timeout = 60000 } = {}) {
  const url = path.startsWith("http") ? path : BASE + path;
  let last = "";
  let network = true; // все попытки упали на сети, ответа не было ни разу
  for (let i = 0; i < tries; i++) {
    if (i) await sleep(Math.min(3000 * 2 ** i, 60000));
    try {
      const r = await fetch(url, { headers: { accept: "application/json", "user-agent": UA }, signal: AbortSignal.timeout(timeout) });
      network = false;
      const t = await r.text();
      if (r.status === 404) return null;
      if (r.ok && t.trim().startsWith("{")) { await sleep(700); return JSON.parse(t); }
      last = `HTTP ${r.status}: ${t.slice(0, 120)}`;
      if (i === tries - 2) {
        const b = await viaBrowser(url);
        if (b.status === 404) return null;
        if (b.status === 200 && b.text.trim().startsWith("{")) return JSON.parse(b.text);
        last = `browser HTTP ${b.status}`;
      }
    } catch (e) {
      last = netReason(e);
    }
  }
  throw new (network ? NetworkError : Error)(`${url}: ${last}`);
}

/** Действующая редакция акта: метаданные, текст (HTML) и дата редакции. null — акта с таким номером нет. */
export async function fetchAct(ngr, lang = "rus") {
  const d = await getJson(`/api/documents/by-ngr/${encodeURIComponent(ngr)}?language=${lang}`);
  if (!d || !d.document) return null;
  const doc = d.document;
  let revision = doc.end_date || doc.start_date || "";
  try {
    const v = await getJson(`/api/documents/${doc.id}/versions?page=1&page_size=500`);
    const cur = (v?.versions || []).filter((x) => x.is_current).sort((a, b) => String(b.revision_date).localeCompare(String(a.revision_date)))[0];
    if (cur?.revision_date) revision = cur.revision_date;
  } catch {}
  return {
    ngr,
    id: doc.id,
    title: doc.title_ru || "",
    officialName: doc.official_name || doc.title_kz || "",
    type: doc.document_type || "",
    status: doc.status || "",
    isActual: doc.is_actual !== false,
    revision: kzDate(revision),
    html: doc.text_content || "",
    url: `${BASE}/rus/docs/${ngr}`,
  };
}

/** Дата по времени Астаны: adilet хранит полночь по Астане как 18:00 UTC предыдущего дня. */
export function kzDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return new Date(d.getTime() + 6 * 3600e3).toISOString().slice(0, 10);
}
export const ruDate = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join(".") : "—");

const ENT = { nbsp: " ", quot: '"', amp: "&", lt: "<", gt: ">", laquo: "«", raquo: "»", ndash: "–", mdash: "—", hellip: "…", apos: "'" };
/** HTML текста акта → абзацы. Сноски и примечания ИЗПИ отбрасываются: это не текст нормы. */
export function htmlToLines(html) {
  const text = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h\d|li|tr|article)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m));
  return text
    .split("\n")
    .map((l) => l.replace(/[\s ]+/g, " ").trim())
    .filter((l) => l && !/^Сноска[.\s:]/.test(l) && !/^Примечание ИЗПИ/i.test(l));
}

/** Абзацы → статьи: { "458": { title, lines } }. */
export function splitArticles(lines) {
  const arts = {};
  let cur = null;
  for (const l of lines) {
    const m = /^Статья\s+(\d+(?:-\d+)*)\s*\.?\s*(.*)$/.exec(l);
    if (m) {
      cur = arts[m[1]] ? null : (arts[m[1]] = { no: m[1], title: m[2].trim(), lines: [] });
      continue;
    }
    if (/^(Глава|Параграф|Раздел|РАЗДЕЛ|ГЛАВА)\s+\S+/.test(l)) { cur = null; continue; }
    if (cur) cur.lines.push(l);
  }
  return arts;
}

/**
 * Казахский текст акта → абзацы: как htmlToLines, плюс без казахских сносок («Ескерту.»), примечаний ИЗПИ
 * и пометок о будущих редакциях («… тармақшаға өзгеріс енгізу көзделген – …»): это не текст нормы.
 */
export function htmlToLinesKk(html) {
  return htmlToLines(html).filter((l) => !/^Ескерту[.\s:]/.test(l) && !(l.length < 300 && /ескертпесі\s*[!.]/i.test(l)) && !KK_FUTURE.test(l));
}
const KK_FUTURE = /(өзгеріс енгізу|өзгерістер енгізу|жаңа редакцияда|толықтыру енгізу|толықтырулар енгізу|алып тастау|алып тасталуы)\s+көзделген/;

/** Казахские абзацы → статьи: «458-бап. Жеткізу шарты» → { "458": { title, lines } }. */
export function splitArticlesKk(lines) {
  const arts = {};
  let cur = null;
  for (const l of lines) {
    const m = /^(\d+(?:-\d+)*)-бап\s*\.?\s*(.*)$/.exec(l);
    if (m) {
      cur = arts[m[1]] ? null : (arts[m[1]] = { no: m[1], title: m[2].trim(), lines: [] });
      continue;
    }
    if (/^\d+(-\d+)?-(тарау|параграф|бөлім|БӨЛІМ)/.test(l) || /^(ЕРЕКШЕ|ЖАЛПЫ) БӨЛІК/.test(l)) { cur = null; continue; }
    if (cur) cur.lines.push(l);
  }
  return arts;
}

export const articleNo = (article) => (/ст\.\s*(\d+(?:-\d+)*)/.exec(article || "") || [])[1] || null;

const LAT = { a: "а", e: "е", o: "о", p: "р", c: "с", x: "х", y: "у", i: "і", A: "А", E: "Е", O: "О", P: "Р", C: "С", X: "Х", I: "І", H: "Н", K: "К", M: "М", T: "Т", B: "В" };
/**
 * Латинские буквы-двойники внутри кириллических слов → кириллица. В казахских текстах adilet вместо «і»
 * часто стоит латинская «i» (и изредка «a», «p»): слово то же, но поиск и проверка орфографии его не видят.
 */
export const cyr = (s) => String(s).replace(/[aeopcxyiAEOPCXIHKMTB]+(?=[а-яёәғқңөұүһіА-ЯЁӘҒҚҢӨҰҮҺІ])|(?<=[а-яёәғқңөұүһіА-ЯЁӘҒҚҢӨҰҮҺІ][aeopcxyiAEOPCXIHKMTB-]*)[aeopcxyiAEOPCXIHKMTB]/g, (m) => [...m].map((c) => LAT[c] || c).join(""));

/** Нормализация для сравнения: кавычки, тире, ё, пробелы, регистр. */
export function norm(s) {
  return cyr(String(s))
    .replace(/[ \s]+/g, " ")
    .replace(/[«»“”„"']/g, '"')
    .replace(/[–—−]/g, "-")
    .replace(/ё/g, "е").replace(/Ё/g, "Е")
    .replace(/теңге/gi, "тенге")
    .toLowerCase()
    .trim();
}
export const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);

/** Части цитаты между «…»: каждая должна дословно стоять в тексте статьи. */
function quoteParts(quote) {
  return String(quote)
    .split("…")
    .map((p) => norm(p).replace(/^[\s,;:.-]+|[\s,;:.-]+$/g, ""))
    .filter((p) => p.length >= 10);
}
export function quoteFound(quote, text) {
  const t = norm(text);
  const parts = quoteParts(quote);
  return parts.length > 0 && parts.every((p) => t.includes(p));
}

const words = (s) => norm(s).replace(/[^a-zа-яәғқңөұүһі0-9 ]/gi, " ").split(" ").filter((w) => w.length > 2);
/**
 * Фрагмент статьи (1–8 (от одного до восьми) абзацев подряд), больше всего похожий на старую цитату:
 * F-мера по общим словам, чтобы не брать ни обрывок, ни всю статью.
 */
export function bestLine(quote, lines) {
  const q = new Set(words(quote));
  // Начало цитаты: фрагмент, который начинается так же, получает преимущество (цитата обычно с начала пункта).
  const head = words(quote).slice(0, 4).join(" ");
  let best = null;
  for (let i = 0; i < lines.length; i++) {
    for (let k = 1; k <= 8 && i + k <= lines.length; k++) {
      const chunk = lines.slice(i, i + k).join(" ");
      const w = new Set(words(chunk));
      if (!w.size) continue;
      let common = 0;
      for (const x of q) if (w.has(x)) common++;
      const prec = common / w.size, rec = common / Math.max(q.size, 1);
      const score = (prec + rec ? (2 * prec * rec) / (prec + rec) : 0) + (head && words(chunk).slice(0, 6).join(" ").includes(head) ? 0.15 : 0);
      if (!best || score > best.score) best = { line: chunk, score };
    }
  }
  return best;
}
/** Текст цитаты без номера пункта в начале («1. …», «2) …»). */
export const stripNumber = (l) => l.replace(/^\d+(-\d+)?[.)]\s*/, "").replace(/;$/, "").trim();

/** Простой построчный diff (LCS) для описания «было/стало». */
export function diffLines(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { out.push("  " + a[i]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push("- " + a[i++]);
    else out.push("+ " + b[j++]);
  }
  while (i < n) out.push("- " + a[i++]);
  while (j < m) out.push("+ " + b[j++]);
  return out;
}

/** МРП из закона о республиканском бюджете. */
export function findMrp(lines) {
  const t = lines.join("\n");
  const m = /месячн\S* расч[её]тн\S* показател\S*[^;\n]{0,300}?\s[-–—]\s*(\d[\d\s ]*)\s*(?:тенге|теңге)/i.exec(t);
  return m ? Number(m[1].replace(/\D/g, "")) : null;
}

/** Число прописью для текстов робота: «41 (сорок один)». */
const ONES = ["ноль", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять", "десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать", "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать"];
const TENS = ["", "", "двадцать", "тридцать", "сорок", "пятьдесят", "шестьдесят", "семьдесят", "восемьдесят", "девяносто"];
const HUND = ["", "сто", "двести", "триста", "четыреста", "пятьсот", "шестьсот", "семьсот", "восемьсот", "девятьсот"];
function inWords(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return [TENS[Math.floor(n / 10)], n % 10 ? ONES[n % 10] : ""].filter(Boolean).join(" ");
  if (n < 1000) return [HUND[Math.floor(n / 100)], n % 100 ? inWords(n % 100) : ""].filter(Boolean).join(" ");
  return String(n);
}
export const num = (n) => `${n} (${inWords(n)})`;

/** Слова без пунктуации, регистра, ё и кавычек: для сравнения «по сути». */
const looseWords = (s) => norm(s).replace(/[^a-zа-яәғқңөұүһі0-9]+/gi, " ").trim().split(" ").filter(Boolean);

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/**
 * Насколько новая цитата отличается от старой:
 *  - same        — совпадают дословно;
 *  - editorial   — изменены только пунктуация или написание слова (1–2 (одна-две) буквы,
 *                  как «заимодатель» → «займодатель»); notes говорят, что именно;
 *  - substantive — другие слова, цифры, добавлен или убран текст.
 * Молча (без юриста) робот применяет только same: ё/е, кавычки и пробелы. Пунктуация может менять
 * смысл («казнить нельзя помиловать»), поэтому editorial идёт юристу с пометкой «изменена пунктуация».
 * notes — что именно поменялось, для отчёта.
 */
export function classifyChange(oldQ, newQ) {
  if (norm(oldQ) === norm(newQ)) return { kind: "same", notes: [] };
  const A = looseWords(oldQ.replace(/…/g, " ")), B = looseWords(newQ.replace(/…/g, " "));
  const n = A.length, m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const hunks = [];
  let i = 0, j = 0, cur = null;
  const flush = () => { if (cur) hunks.push(cur); cur = null; };
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) { flush(); i++; j++; }
    else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) { (cur ??= { del: [], add: [] }).add.push(B[j++]); }
    else { (cur ??= { del: [], add: [] }).del.push(A[i++]); }
  }
  flush();
  const notes = [];
  for (const h of hunks) {
    const ok = h.del.length === h.add.length && h.del.every((w, k) => {
      const v = h.add[k];
      return !/\d/.test(w + v) && Math.min(w.length, v.length) >= 4 && lev(w, v) <= 2;
    });
    if (!ok) return { kind: "substantive", notes: hunks.map((x) => `«${x.del.join(" ") || "—"}» → «${x.add.join(" ") || "—"}»`) };
    notes.push(...h.del.map((w, k) => `написание: «${w}» → «${h.add[k]}»`));
  }
  if (!hunks.length) notes.push("пунктуация");
  else if (looseWords(oldQ).join(" ") !== looseWords(newQ).join(" ")) {
    // слова поменялись только написанием; пунктуация могла поменяться тоже
    if (norm(oldQ).replace(/[^ .,;:()"-]/g, "") !== norm(newQ).replace(/[^ .,;:()"-]/g, "")) notes.push("пунктуация");
  }
  return { kind: "editorial", notes: [...new Set(notes)] };
}

/**
 * Обрезает найденный фрагмент до того, что цитировалось: лишние предложения в начале и в конце
 * (почти без общих слов со старой цитатой) отбрасываются.
 */
export function trimToQuote(chunk, oldQ) {
  const q = new Set(looseWords(oldQ));
  const parts = chunk.split(/(?<=[.;:])\s+/);
  const share = (s) => { const w = looseWords(s); return w.length ? w.filter((x) => q.has(x)).length / w.length : 0; };
  let a = 0, b = parts.length - 1;
  while (a < b && share(parts[a]) < 0.3) a++;
  while (b > a && share(parts[b]) < 0.3) b--;
  return parts.slice(a, b + 1).join(" ");
}
