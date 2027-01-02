const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { pathToFileURL } = require("node:url");
const { test: base, expect } = require("playwright/test");

const FILE = process.env.LEGAL_LEGO_FILE || path.join(__dirname, "..", "..", "dist", "legal-lego.html");
const URL0 = pathToFileURL(FILE).href;
/** Примерные значения анкет и список документов: scripts/offline-fixtures.mjs. */
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "fixtures.json"), "utf8"));

/**
 * Единственное, что странице разрешено спросить в сети: состояние робота и свежую ленту.
 * Без сети эти запросы падают, страница обязана жить без них.
 */
const ROBOT = /^https:\/\/raw\.githubusercontent\.com\/santillio\/legal-lego\/adilet-watcher-state\/(status|feed)\.json/;

/** Мусор, которого не бывает в нормальном тексте: пустые значения и сырая разметка шаблонов. */
const GARBAGE = /undefined|\bNaN\b|\[object Object\]|\{\w+(:\w+)*\}|\[\[|(^|\n)@[\w|]+ /;

/** Страница, которая после теста сама проверяет: ошибок в консоли нет, в сеть никто не ходил. */
const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    const requests = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && !ROBOT.test(m.location().url)) errors.push(m.text());
    });
    page.on("request", (r) => {
      if (!/^(file|data|blob|about):/.test(r.url()) && !ROBOT.test(r.url())) requests.push(r.url());
    });
    await use(page);
    expect.soft([...new Set(errors)], "ошибки в консоли браузера").toEqual([]);
    expect.soft([...new Set(requests)], "страница полезла в интернет").toEqual([]);
  },
});

/** Открыть страницу с чистого листа (#/…); плашку первого визита по умолчанию закрываем заранее. */
async function open(page, route = "#/", { lang = "ru", notice = true, storage = {} } = {}) {
  await page.goto(URL0);
  await page.evaluate(
    ([l, n, s]) => {
      localStorage.clear();
      if (l !== "ru") localStorage.setItem("lc-kz:lang", l);
      if (n) localStorage.setItem("lc-kz:notice", "1");
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
    },
    [lang, notice, storage],
  );
  await page.goto(URL0 + route);
  await page.reload();
  await expect(page.locator(".site-head")).toBeVisible();
}

const hash = (page) => page.evaluate(() => location.hash);
const field = (page, tpl, key) => page.locator(`[id="${tpl}-${key}"]`);
const downloadBtn = (page) => page.locator(".form .actions button.pri");

/** Заполнить все видимые поля анкеты примерами; поля, которые появились после выбора, тоже. */
async function fillForm(page, tpl, values, skip = new Set()) {
  const done = new Set(skip);
  for (let pass = 0; pass < 5; pass++) {
    const list = await page.locator(".form fieldset :is(input, textarea, select)").evaluateAll((els) => els.map((e) => ({ id: e.id, tag: e.tagName, type: e.type })));
    const todo = list.filter((f) => !done.has(f.id));
    if (!todo.length) return;
    for (const f of todo) {
      done.add(f.id);
      const v = values[f.id.slice(tpl.length + 1)];
      const el = page.locator(`[id="${f.id}"]`);
      if (!(await el.count())) continue;
      if (f.type === "checkbox") await el.setChecked(!!v);
      else if (f.tag === "SELECT") { if (v) await el.selectOption(v); }
      else if (v) await el.fill(v);
    }
  }
}

/** Файлы из .docx (это zip): имя → содержимое. */
function unzip(buf) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new Error("это не zip: файл .docx повреждён");
  const out = {};
  let p = buf.readUInt32LE(end + 16);
  for (let i = buf.readUInt16LE(end + 10); i > 0; i--) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const n = buf.readUInt16LE(p + 28), x = buf.readUInt16LE(p + 30), c = buf.readUInt16LE(p + 32), at = buf.readUInt32LE(p + 42);
    const from = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28);
    const raw = buf.subarray(from, from + size);
    out[buf.toString("utf8", p + 46, p + 46 + n)] = (method === 8 ? zlib.inflateRawSync(raw) : raw).toString("utf8");
    p += 46 + n + x + c;
  }
  return out;
}

/** Нажать «Скачать .docx» и вернуть имя файла и текст документа. */
async function downloadDocx(page) {
  const [dl] = await Promise.all([page.waitForEvent("download"), downloadBtn(page).click()]);
  const files = unzip(fs.readFileSync(await dl.path()));
  expect(Object.keys(files), "в .docx нет нужных частей").toEqual(expect.arrayContaining(["[Content_Types].xml", "word/document.xml"]));
  const text = files["word/document.xml"]
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
  return { name: dl.suggestedFilename(), text };
}

module.exports = { test, expect, FILE, URL0, FIX, GARBAGE, open, hash, field, downloadBtn, fillForm, downloadDocx };
