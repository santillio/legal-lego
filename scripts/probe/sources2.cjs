// Разведка №2 источников ленты (через браузер — у части сайтов неполная цепочка сертификатов). Удалить.
const fs = require("node:fs");
const { chromium } = require("playwright");
const out = "probe-out2"; fs.mkdirSync(out, { recursive: true });
const UA = "legal-lego-adilet-watcher/1.0 (+https://github.com/santillio/legal-lego)";
(async () => {
  const log = [];
  for (const [i, u] of ["https://legalacts.egov.kz/list", "https://www.zakon.kz/google-news-sitemap.xml"].entries()) {
    try { const r = await fetch(u, { headers: { "user-agent": UA } }); const t = await r.text(); fs.writeFileSync(`${out}/f${i}.txt`, t.slice(0, 400000)); log.push(`f${i} ${r.status} ${t.length} ${u}`); } catch (e) { log.push(`f${i} ERR ${u} ${e.message}`); }
  }
  const b = await chromium.launch();
  const ctx = await b.newContext({ userAgent: UA, locale: "ru-RU" });
  const pages = ["https://quryltai.kz/robots.txt", "https://quryltai.kz/", "https://quryltai.kz/ru", "https://www.parlam.kz/robots.txt", "https://www.parlam.kz/ru", "https://mazhilis.parlam.kz/ru"];
  for (const [i, u] of pages.entries()) {
    const p = await ctx.newPage();
    const api = [];
    p.on("response", async (r) => { if (["xhr", "fetch"].includes(r.request().resourceType())) { let t = ""; try { t = (await r.text()).slice(0, 2000); } catch {} api.push({ u: r.url(), s: r.status(), t }); } });
    try {
      const r = await p.goto(u, { waitUntil: "networkidle", timeout: 60000 });
      await p.waitForTimeout(1500);
      const text = await p.evaluate(() => document.body ? document.body.innerText : "");
      const links = await p.evaluate(() => [...document.querySelectorAll("a")].map((a) => a.href + " | " + a.innerText.trim().slice(0, 80)));
      fs.writeFileSync(`${out}/p${i}.txt`, `${u}\n${p.url()}\n${r && r.status()}\n\n${text.slice(0, 50000)}\n\n=== LINKS\n${links.join("\n")}\n\n=== API\n${JSON.stringify(api, null, 1).slice(0, 50000)}`);
      log.push(`p${i} ${r && r.status()} ${u} -> ${p.url()} text=${text.length} links=${links.length} api=${api.length}`);
    } catch (e) { log.push(`p${i} ERR ${u} ${e.message.slice(0, 150)}`); }
    await p.close();
  }
  await b.close();
  fs.writeFileSync(`${out}/index.tsv`, log.join("\n") + "\n"); console.log(log.join("\n"));
})();
