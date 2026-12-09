// Разведка №3: полный список legalacts и законопроекты Курултая. Удалить.
const fs = require("node:fs");
const { chromium } = require("playwright");
const out = "probe-out3"; fs.mkdirSync(out, { recursive: true });
const UA = "legal-lego-adilet-watcher/1.0 (+https://github.com/santillio/legal-lego)";
(async () => {
  const r = await fetch("https://legalacts.egov.kz/list", { headers: { "user-agent": UA } });
  fs.writeFileSync(`${out}/legalacts.html`, await r.text());
  const b = await chromium.launch();
  const p = await b.newPage({ userAgent: UA, locale: "ru-RU" });
  for (const [n, u] of [["legalacts", "https://legalacts.egov.kz/list"], ["bills", "https://quryltai.kz/ru/all-bill"], ["bill84", "https://quryltai.kz/ru/all-bill/84"]]) {
    try {
      await p.goto(u, { waitUntil: "networkidle", timeout: 90000 });
      await p.waitForTimeout(2000);
      const text = await p.evaluate(() => document.body.innerText);
      const links = await p.evaluate(() => [...document.querySelectorAll("a")].map((a) => a.href + " | " + a.innerText.trim().replace(/\s+/g, " ").slice(0, 200)));
      fs.writeFileSync(`${out}/${n}.txt`, text + "\n\n=== LINKS\n" + links.join("\n"));
    } catch (e) { fs.writeFileSync(`${out}/${n}.txt`, "ERR " + e.message); }
  }
  await b.close();
})();
