/**
 * Проверка страницы сверки норм (/review) в настоящем браузере по статической сборке сайта (out/).
 * Запуск: npm run build:pages && npm run build:offline && npm run e2e:review
 *  - страница открывается без ошибок, в списке все нормы с пометкой «проверить» и казахские цитаты;
 *  - «Сверено» и «Исправить» сохраняются в браузере и переживают перезагрузку;
 *  - «Отправить на сборку» открывает GitHub issue, JSON в нём совпадает с решениями;
 *  - ссылки на /review нет ни на одной странице сайта, в офлайн-файле страницы нет.
 * Скриншоты — e2e-report/review-*.png.
 */
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const out = path.join(root, "out");
const report = path.join(root, "e2e-report");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain", ".woff2": "font/woff2", ".svg": "image/svg+xml" };

function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/legal-lego/, "");
    let f = path.join(out, p);
    if (!f.startsWith(out)) return res.writeHead(403).end();
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
    if (!fs.existsSync(f)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(0, "127.0.0.1", () => r(srv)));
}

(async () => {
  const problems = [];
  const check = (ok, msg) => { if (!ok) problems.push(msg); };
  fs.mkdirSync(report, { recursive: true });

  // Страница не светится: ни одна страница сайта на неё не ссылается, в офлайн-файле её нет.
  const htmls = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.name === "index.html") htmls.push(f); } })(out);
  for (const f of htmls) if (!f.includes(`${path.sep}review${path.sep}`)) check(!/href="[^"]*\/review\/?"/.test(fs.readFileSync(f, "utf8")), `ссылка на /review в ${path.relative(out, f)}`);
  const offline = path.join(root, "dist", "legal-lego.html");
  if (fs.existsSync(offline)) check(!fs.readFileSync(offline, "utf8").includes("Отправить на сборку"), "страница сверки попала в офлайн-файл");

  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/legal-lego/review/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  await page.addInitScript(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; });
  await page.goto(base);
  await page.waitForSelector(".rv-item, .rv-empty");

  const robots = await page.getAttribute('meta[name="robots"]', "content");
  check(/noindex/.test(robots || ""), "нет noindex");
  const ru = await page.locator(".rv-item").count();
  let kk = 0;
  if (ru === 0) {
    // Всё принято юристом (так было после 11.12.2026): страница честно пустая на обеих вкладках, кнопка отправки неактивна.
    check((await page.locator(".rv-empty").count()) === 1, "пустой список без надписи «Здесь всё сверено»");
    check(await page.getByRole("button", { name: "Отправить на сборку" }).isDisabled(), "«Отправить на сборку» активна при пустом списке");
    await page.getByRole("button", { name: /Казахские цитаты/ }).click();
    kk = await page.locator(".rv-item").count();
    check(kk > 0 || (await page.locator(".rv-empty").count()) === 1, "казахская вкладка пустая без надписи");
    await page.screenshot({ path: path.join(report, "review-empty.png") });
  } else {
    const watcher = page.locator(".rv-item", { hasText: "Adilet Watcher нашёл новую редакцию" });
    check((await watcher.count()) > 0, "нет норм от Adilet Watcher");
    check((await page.locator(".rv-diff del, .rv-diff ins").count()) > 0, "нет подсветки было/стало");
    await page.screenshot({ path: path.join(report, "review-ru.png"), fullPage: false });

    // «Сверено» у первой, «Исправить» у второй.
    const first = page.locator(".rv-item").nth(0), second = page.locator(".rv-item").nth(1);
    const k1 = await first.getAttribute("data-key"), k2 = await second.getAttribute("data-key");
    await first.getByRole("button", { name: "Сверено" }).click();
    check(await first.evaluate((e) => e.classList.contains("rv-ok")), "«Сверено» не отметилось");
    await second.getByRole("button", { name: "Исправить" }).click();
    await second.locator("textarea").fill("Исправленный текст для проверки");
    await second.locator('input[type="text"]').fill("комментарий");
    await second.getByRole("button", { name: "Сохранить исправление" }).click();
    check(await second.evaluate((e) => e.classList.contains("rv-fix")), "«Исправить» не сохранилось");

    // Казахская вкладка.
    await page.getByRole("button", { name: /Казахские цитаты/ }).click();
    kk = await page.locator(".rv-item").count();
    check(kk > 0, "казахских цитат нет");
    const k3 = await page.locator(".rv-item").nth(0).getAttribute("data-key");
    await page.locator(".rv-item").nth(0).getByRole("button", { name: "Сверено" }).click();
    await page.screenshot({ path: path.join(report, "review-kk.png") });

    await page.reload();
    await page.waitForSelector(".rv-item");
    check((await page.locator(".rv-bar b").textContent()) === "3", "решения не пережили перезагрузку");

    await page.getByRole("button", { name: "Отправить на сборку" }).click();
    const opened = await page.evaluate(() => window.__opened);
    check(opened.length === 1, "issue не открылся");
    if (opened[0]) {
      const u = new URL(opened[0]);
      check(u.origin + u.pathname === "https://github.com/santillio/legal-lego/issues/new", `не тот адрес issue: ${u.pathname}`);
      const body = u.searchParams.get("body") || "";
      check(body.includes("<!-- norm-review -->"), "в issue нет метки для робота");
      const j = JSON.parse((/```json\s*([\s\S]*?)```/.exec(body) || [])[1] || "{}");
      const keys = (j.decisions || []).map((d) => `${d.id}:${d.lang}`).sort();
      check(JSON.stringify(keys) === JSON.stringify([k1, k2, k3].sort()), `решения в issue: ${keys.join(", ")}`);
      const fix = (j.decisions || []).find((d) => `${d.id}:${d.lang}` === k2);
      check(fix?.action === "fix" && fix.text === "Исправленный текст для проверки" && fix.note === "комментарий", "исправление в issue не то");
  }
  await page.screenshot({ path: path.join(report, "review-sent.png") });
  }

  // Тёмная тема и телефон: страница не разваливается.
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
  const pp = await phone.newPage();
  await pp.goto(base);
  await pp.waitForSelector(".rv-item, .rv-empty");
  const overflow = await pp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  check(!overflow, "горизонтальная прокрутка на телефоне");
  await pp.screenshot({ path: path.join(report, "review-mobile-dark.png") });

  check(errors.length === 0, `ошибки в консоли: ${errors.join(" | ")}`);
  await browser.close();
  srv.close();

  const md = [`# Страница сверки норм`, "", `Норм: ${ru}, казахских цитат: ${kk}, страниц сайта без ссылки на /review: ${htmls.length - 1}.`, "", problems.length ? "## Проблемы\n\n" + problems.map((p) => `- ${p}`).join("\n") : "Проблем нет."].join("\n");
  fs.writeFileSync(path.join(report, "review.md"), md + "\n");
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  console.log(md);
  process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
