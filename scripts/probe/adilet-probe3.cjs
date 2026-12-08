// Разведка №3: параметры поиска adilet.
const fs = require("node:fs");
const out = "probe-out3"; fs.mkdirSync(out, { recursive: true });
const save = (n, s) => fs.writeFileSync(`${out}/${n}`, s);
const log = [];
(async () => {
  const html = await (await fetch("https://adilet.zan.kz/rus")).text();
  const main = [...html.matchAll(/src="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1])[0];
  const code = await (await fetch("https://adilet.zan.kz" + main)).text();
  const chunks = [...new Set([...code.matchAll(/assets\/((AdvancedSearch|ApiDocs|Laws|Search|LawDetail)[A-Za-z]*-[A-Za-z0-9_-]+\.js)/g)].map((m) => m[1]))];
  for (const c of chunks) { const t = await (await fetch("https://adilet.zan.kz/assets/" + c)).text(); save(c, t); log.push(`chunk ${c} ${t.length}`); }
  const Q = [
    "/api/documents?page=1&page_size=5",
    "/api/documents?page=1&page_size=5&document_type=Закон",
    "/api/documents?page=1&page_size=5&sort=-adoption_date",
    "/api/documents?page=1&page_size=5&ad_from=2026-12-01&ad_to=2026-12-08",
    "/api/documents?page=1&page_size=5&adoption_date_from=2026-12-01&adoption_date_to=2026-12-08",
    "/api/documents/search?q=поставка&page_size=5",
    "/api/documents/search?query=поставка&page_size=5",
    "/api/documents/search?ad_from=2026-12-01&ad_to=2026-12-08&page_size=5",
    "/api/documents/search?document_type=Закон&ad_from=2026-11-01&ad_to=2026-12-08&page_size=5",
    "/api/documents/search?language=rus&ad_from=2026-11-01&ad_to=2026-12-08&page_size=5",
  ];
  for (const q of Q) {
    try { const r = await fetch("https://adilet.zan.kz" + encodeURI(q)); const t = await r.text(); log.push(`${r.status} len=${t.length} ${q} :: ${t.slice(0, 300).replace(/\n/g, " ")}`); }
    catch (e) { log.push(`ERR ${q} ${e.message}`); }
  }
  save("index.txt", log.join("\n")); console.log(log.join("\n"));
})();
