// Временная разведка №2: API adilet без браузера и через браузер.
const fs = require("node:fs");
const { chromium } = require("playwright");
const out = "probe-out2";
fs.mkdirSync(out, { recursive: true });
const log = [];
const save = (name, s) => fs.writeFileSync(`${out}/${name}`, s);
(async () => {
  // 1) без браузера
  for (const u of [
    "https://adilet.zan.kz/api/documents/by-ngr/K990000409_?language=rus",
    "https://adilet.zan.kz/api/documents/latest-by-category?language=rus",
  ]) {
    try {
      const r = await fetch(u, { headers: { accept: "application/json" } });
      const t = await r.text();
      log.push(`plain ${r.status} ${u} len=${t.length} ct=${r.headers.get("content-type")}`);
      save("plain-" + log.length + ".txt", t.slice(0, 20000));
    } catch (e) { log.push(`plain ERR ${u} ${e.message}`); }
  }
  // 2) JS-бандл: список эндпоинтов
  try {
    const html = await (await fetch("https://adilet.zan.kz/rus")).text();
    const js = [...html.matchAll(/src="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);
    for (const j of js) {
      const code = await (await fetch("https://adilet.zan.kz" + j)).text();
      save("bundle.js", code);
      const eps = [...new Set([...code.matchAll(/["'`](\/api\/[^"'`]{2,120})["'`]/g)].map((m) => m[1]))];
      const eps2 = [...new Set([...code.matchAll(/api\/[a-zA-Z0-9_\-\/${}.?=&]{3,120}/g)].map((m) => m[0]))];
      save("endpoints.txt", eps.join("\n") + "\n----\n" + eps2.join("\n"));
      log.push(`bundle ${j} len=${code.length} endpoints=${eps.length}/${eps2.length}`);
    }
  } catch (e) { log.push("bundle ERR " + e.message); }
  // 3) через браузер: полный JSON документа и поиск
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const xhrs = [];
  page.on("response", async (r) => {
    if (!r.url().includes("/api/")) return;
    let b = ""; try { b = await r.text(); } catch {}
    xhrs.push({ url: r.url(), status: r.status(), method: r.request().method(), post: r.request().postData(), body: b.slice(0, 6000) });
  });
  await page.goto("https://adilet.zan.kz/rus", { waitUntil: "networkidle" });
  const full = await page.evaluate(async () => (await fetch("/api/documents/by-ngr/K990000409_?language=rus")).text());
  save("by-ngr-full.json", full);
  log.push("browser by-ngr len=" + full.length);
  // поиск: пробуем ввести запрос в поисковую строку
  for (const u of ["https://adilet.zan.kz/rus/search/docs?q=%D0%BF%D1%80%D0%B8%D0%BA%D0%B0%D0%B7", "https://adilet.zan.kz/rus/search/docs/fulltext=%D0%BF%D0%BE%D1%81%D1%82%D0%B0%D0%B2%D0%BA%D0%B0", "https://adilet.zan.kz/rus/search/docs?type=Закон&sort=date"]) {
    await page.goto(u, { waitUntil: "networkidle" }).catch(() => {});
    await page.waitForTimeout(2000);
  }
  try {
    await page.goto("https://adilet.zan.kz/rus/search/docs", { waitUntil: "networkidle" });
    const inp = page.locator("input").first();
    await inp.fill("о внесении изменений");
    await inp.press("Enter");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(3000);
    save("search.txt", await page.evaluate(() => document.body.innerText));
    save("search-url.txt", page.url());
  } catch (e) { log.push("search ERR " + e.message); }
  save("xhrs.json", JSON.stringify(xhrs, null, 1));
  await browser.close();
  save("index.txt", log.join("\n"));
  console.log(log.join("\n"));
})();
