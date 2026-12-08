// Временная разведка: как adilet.zan.kz отдаёт документы. Удалить после настройки робота.
const fs = require("node:fs");
const { chromium } = require("playwright");
const out = "probe-out";
fs.mkdirSync(out, { recursive: true });
const URLS = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ locale: "ru-RU" });
  const log = [];
  for (const [i, url] of URLS.entries()) {
    const page = await ctx.newPage();
    const net = [];
    page.on("response", async (r) => {
      const t = r.request().resourceType();
      if (!["xhr", "fetch", "document"].includes(t)) return;
      let body = "";
      try { body = (await r.text()).slice(0, 3000); } catch {}
      net.push({ url: r.url(), status: r.status(), type: t, ct: r.headers()["content-type"], body });
    });
    let status = "?";
    try {
      const resp = await page.goto(url, { waitUntil: "networkidle", timeout: 90000 });
      status = resp ? resp.status() : "null";
    } catch (e) { status = "ERR " + e.message.slice(0, 200); }
    await page.waitForTimeout(3000);
    const html = await page.content().catch(() => "");
    const text = await page.evaluate(() => document.body ? document.body.innerText : "").catch(() => "");
    const links = await page.evaluate(() => [...document.querySelectorAll("a")].map((a) => a.href + " | " + a.innerText.trim().slice(0, 80))).catch(() => []);
    fs.writeFileSync(`${out}/${i}.html`, html);
    fs.writeFileSync(`${out}/${i}.txt`, text);
    fs.writeFileSync(`${out}/${i}.links.txt`, links.join("\n"));
    fs.writeFileSync(`${out}/${i}.net.json`, JSON.stringify(net, null, 1));
    log.push(`${i}\t${status}\t${url}\thtml=${html.length}\ttext=${text.length}\tnet=${net.length}`);
    await page.close();
  }
  fs.writeFileSync(`${out}/index.tsv`, log.join("\n") + "\n");
  console.log(log.join("\n"));
  await browser.close();
})();
