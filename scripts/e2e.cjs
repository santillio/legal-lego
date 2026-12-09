/**
 * Проверка в настоящем браузере (Chromium через Playwright) по собранному офлайн-файлу dist/legal-lego.html.
 * Запуск: npm run build:offline && npm run e2e
 *
 * Страница «Об Adilet Watcher»: ссылки, цифры, список актов.
 * Главная (лента новостей): записи, вкладки, фильтр, ссылки на шаблоны, поиск → каталог, переход к отрасли.
 * Для каждого документа, на русском и казахском, для каждого вида документа:
 *  - страница открывается без ошибок в консоли;
 *  - в тексте нет «undefined», «NaN» и сырой разметки шаблона;
 *  - каждое подсвеченное место в документе открывается для правки по клику;
 *  - в русском документе у цитат норм нет пометки «проверить» (все цитаты сверены).
 * Итог пишется в e2e-report/report.md (и в сводку GitHub Actions), скриншоты — в e2e-report/*.png.
 * Если есть хоть одна проблема, скрипт завершается с ошибкой и деплой не идёт.
 */
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const file = "file://" + path.join(root, "dist", "legal-lego.html");
const outDir = path.join(root, "e2e-report");
const registry = JSON.parse(fs.readFileSync(path.join(root, "src/core/registry.json"), "utf8"));
const IDS = registry.docs.map((d) => d.id);
/** Документы с нормами, которые поправил Adilet Watcher: там «проверить» у цитаты стоит законно, до проверки юристом. */
function watcherDocs() {
  const os = require("node:os");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "e2e-"));
  const entry = path.join(tmp, "entry.ts");
  fs.writeFileSync(entry, `export { NORMS } from ${JSON.stringify(path.join(root, "src/core/norms"))};\nexport { SPECS } from ${JSON.stringify(path.join(root, "src/core/specs"))};\n`);
  require("esbuild").buildSync({ entryPoints: [entry], bundle: true, platform: "node", format: "cjs", outfile: path.join(tmp, "b.cjs"), logLevel: "warning" });
  const { NORMS, SPECS } = require(path.join(tmp, "b.cjs"));
  const flagged = (id) => String(NORMS[id]?.source ?? "").startsWith("Adilet Watcher");
  return new Set(SPECS.filter((s) => (s.basis || []).some(flagged)).map((s) => s.doc));
}
const WATCHER_DOCS = watcherDocs();
const SHOTS = new Set(["claims-02", "complaints-07", "applications-11", "contracts-01", "poa-01"]);

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const started = Date.now();
  const browser = await chromium.launch();
  const problems = [];
  const rows = [];
  let views = 0;
  let clicks = 0;
  for (const lang of ["ru", "kk"]) {
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(file);
    await page.evaluate((l) => {
      localStorage.setItem("lc-kz:lang", l);
      localStorage.setItem("lc-kz:notice", "1");
    }, lang);
    // Главная: лента новостей, вкладки, фильтр «касается шаблонов», поиск документа и переход в каталог.
    await page.goto(`${file}#/`);
    await page.reload();
    await page.waitForTimeout(300);
    const feedItems = await page.locator(".nf-item").count();
    if (!feedItems) problems.push(`${lang} главная: в ленте нет записей`);
    const feedText = await page.locator("main").innerText();
    if (/undefined|NaN|\{\w+\}/.test(feedText)) problems.push(`${lang} главная: undefined/NaN/{…} в тексте ленты`);
    for (const tab of await page.locator(".nf-tabs button").all()) {
      await tab.click();
      if (!(await page.locator(".nf-item").count())) problems.push(`${lang} главная: пустая вкладка «${await tab.innerText()}»`);
    }
    await page.locator(".nf-tabs button").first().click();
    await page.locator(".nf-filter input").first().check();
    const ours = await page.locator(".nf-item").count();
    if (!ours || ours >= feedItems) problems.push(`${lang} главная: фильтр «касается шаблонов» не сработал (${ours} из ${feedItems})`);
    if (await page.locator(".nf-item:not(.nf-k-service) .nf-touch").count() !== (await page.locator(".nf-item:not(.nf-k-service)").count())) problems.push(`${lang} главная: в фильтре «касается шаблонов» есть записи без шаблонов`);
    await page.locator(".nf-filter input").first().uncheck();
    await page.locator(".nf-touch a").first().click();
    await page.waitForTimeout(300);
    if (!/#\/d\/[\w-]+$/.test(page.url()) || !(await page.locator("article.sheet").count())) problems.push(`${lang} главная: ссылка «Касается» не открыла документ`);
    await page.goto(`${file}#/`);
    await page.screenshot({ path: path.join(outDir, `${lang}-home.png`) });
    await page.locator("#nf-q").fill(lang === "kk" ? "сенімхат" : "доверенность");
    await page.locator(".nf-find button").click();
    await page.waitForTimeout(200);
    const found = Number(((await page.locator(".results-h").innerText().catch(() => "")).match(/\d+/) || [0])[0]);
    if (!page.url().includes("#/documents?q=") || !found) problems.push(`${lang} главная: поиск не открыл каталог с результатами (${page.url().split("#")[1]}, найдено ${found})`);
    await page.goto(`${file}#/documents?b=labor`);
    await page.reload();
    await page.waitForTimeout(300);
    const top = await page.locator("#branch-labor").evaluate((e) => e.getBoundingClientRect().top).catch(() => null);
    if (top === null || top < -5 || top > 300) problems.push(`${lang} каталог: ссылка на отрасль не прокрутила к разделу (top=${top})`);

    // «Об Adilet Watcher»: ссылки из шапки ленты и из подвала, цифры, список актов.
    await page.goto(`${file}#/`);
    await page.reload();
    await page.locator(".nf-lead a").click();
    await page.waitForTimeout(200);
    if (!page.url().endsWith("#/watcher")) problems.push(`${lang} главная: ссылка «Кто такой Adilet Watcher» не открыла страницу робота`);
    if (!(await page.locator(".site-foot a[href='#/watcher']").count())) problems.push(`${lang}: в подвале нет ссылки на страницу робота`);
    const awText = await page.locator("main").innerText();
    if (/undefined|NaN|\{\w+\}/.test(awText) || (await page.locator(".aw-about h2").count()) < 6) problems.push(`${lang} страница робота: текст не собрался`);
    await page.locator(".aw-about button[aria-expanded]").click();
    const actsN = await page.locator(".aw-acts li").count();
    if (actsN < 50) problems.push(`${lang} страница робота: в списке актов ${actsN}`);
    await page.screenshot({ path: path.join(outDir, `${lang}-watcher.png`), fullPage: true });

    for (const id of IDS) {
      await page.goto(`${file}#/d/${id}`);
      await page.reload();
      const sheet = page.locator("article.sheet");
      if (!(await sheet.count())) {
        rows.push([lang, id, "справка", "—", "—", "—"]);
        continue;
      }
      const sel = page.locator(`select#${id}-variant`);
      const variants = (await sel.count()) ? await sel.locator("option").evaluateAll((os) => os.map((o) => o.value)) : [""];
      for (const v of variants) {
        if (v) {
          await sel.selectOption(v);
          await page.waitForTimeout(30);
        }
        const name = `${lang} ${id}${v ? " " + v : ""}`;
        const text = await sheet.innerText();
        if (/(^|\n)@[\w|]+ /.test(text) || /\{\w+(:\w+)?\}|\[\[/.test(text)) problems.push(`${name}: сырая разметка шаблона`);
        if (/undefined|NaN/.test(text)) problems.push(`${name}: undefined/NaN в тексте`);
        const quoteFlags = (text.match(/»\s*\d*\s*проверить/g) || []).length;
        if (lang === "ru" && quoteFlags && !WATCHER_DOCS.has(id)) problems.push(`${name}: у цитаты осталась пометка «проверить»`);
        const fields = page.locator("article.sheet .fld");
        const n = await fields.count();
        let opened = 0;
        for (let i = 0; i < n; i++) {
          await fields.nth(i).click();
          if (await page.locator("article.sheet .inline-edit input, article.sheet .inline-edit textarea, article.sheet .inline-edit select").count()) opened++;
          else problems.push(`${name}: место ${i + 1} не открылось для правки`);
          await page.keyboard.press("Escape");
        }
        clicks += opened;
        views++;
        const flags = (text.match(/проверить|тексеру/g) || []).length;
        rows.push([lang, id, v || "—", String(n), `${opened}/${n}`, String(flags)]);
      }
      if (SHOTS.has(id)) await page.screenshot({ path: path.join(outDir, `${lang}-${id}.png`), fullPage: true });
    }
    if (errors.length) problems.push(`${lang}: ошибки в консоли браузера: ${[...new Set(errors)].slice(0, 5).join(" | ")}`);
    await ctx.close();
  }
  await browser.close();

  const secs = Math.round((Date.now() - started) / 1000);
  const report = [
    `# Проверка в браузере`,
    ``,
    `Дата: ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC. Время: ${secs} с.`,
    `Документов: ${IDS.length}, видов документа на двух языках: ${views}, кликов по местам правки: ${clicks}.`,
    ``,
    problems.length ? `## Проблемы (${problems.length})\n\n${problems.map((p) => `- ${p}`).join("\n")}` : `## Проблем нет`,
    ``,
    `## По документам`,
    ``,
    `«Пометки» — сколько раз в тексте стоит «проверить»/«тексеру» (в казахском остаются у цитат: перевод не сверен с официальным казахским текстом).`,
    ``,
    `| Язык | Документ | Вид | Мест правки | Открылось | Пометки |`,
    `|---|---|---|---|---|---|`,
    ...rows.map((r) => `| ${r.join(" | ")} |`),
    ``,
  ].join("\n");
  fs.writeFileSync(path.join(outDir, "report.md"), report);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report.split("## По документам")[0]);
  console.log(`видов: ${views}, кликов: ${clicks}, проблем: ${problems.length}, ${secs} с`);
  if (problems.length) {
    console.log(problems.join("\n"));
    process.exit(1);
  }
})();
