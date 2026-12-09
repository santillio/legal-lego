// Временная разведка источников для ленты: robots.txt, доступность, структура страниц. Удалить.
const fs = require("node:fs");
const out = "probe-out"; fs.mkdirSync(out, { recursive: true });
const UA = "legal-lego-adilet-watcher/1.0 (+https://github.com/santillio/legal-lego)";
const URLS = [
  "https://legalacts.egov.kz/robots.txt", "https://legalacts.egov.kz/", "https://legalacts.egov.kz/npalist",
  "https://www.parlam.kz/robots.txt", "https://www.parlam.kz/ru", "https://www.parlam.kz/ru/mazhilis/lawprojects",
  "https://www.zakon.kz/robots.txt", "https://www.zakon.kz/rss/", "https://www.zakon.kz/rss.xml", "https://www.zakon.kz/",
  "https://senate.parlam.kz/robots.txt", "https://senate.parlam.kz/ru-RU/lawprojects",
  "https://mazhilis.parlam.kz/robots.txt", "https://mazhilis.parlam.kz/ru/lawprojects",
  "https://adilet.zan.kz/robots.txt",
];
(async () => {
  const log = [];
  for (const [i, u] of URLS.entries()) {
    try {
      const r = await fetch(u, { headers: { "user-agent": UA }, redirect: "follow" });
      const t = await r.text();
      fs.writeFileSync(`${out}/${i}.txt`, `${u}\n${r.url}\n${r.status} ${r.headers.get("content-type")}\n\n` + t.slice(0, 200000));
      log.push(`${i}\t${r.status}\t${t.length}\t${u} -> ${r.url}`);
    } catch (e) { log.push(`${i}\tERR\t${u}\t${e.message} ${e.cause?.code || ""}`); }
  }
  fs.writeFileSync(`${out}/index.tsv`, log.join("\n") + "\n"); console.log(log.join("\n"));
})();
