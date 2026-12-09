// Adilet Watcher: копит новые акты из открытой ленты adilet «последние акты по видам».
// Лента отдаёт по 5 (пять) свежих актов каждого вида, поэтому робот читает её каждые 4 (четыре) часа.
// Запуск: node scripts/adilet-watcher/collect.mjs <папка-состояния>
import { getJson, kzDate } from "./lib.mjs";
import { readJson, writeJson } from "./project.mjs";

const STATE = process.argv[2] || "watcher-state";
const file = `${STATE}/seen.json`;
const seen = readJson(file, { acts: {}, lastIssue: null });
const now = new Date().toISOString();
let added = 0;
for (const lang of ["rus"]) {
  const d = await getJson(`/api/documents/latest-by-category?language=${lang}`);
  for (const g of d?.groups || []) {
    for (const x of g.documents || []) {
      if (!x.ngr || seen.acts[x.ngr]) continue;
      seen.acts[x.ngr] = { title: x.title_ru || x.title_kz, name: x.title_kz, type: x.document_type, cat: g.code, adopted: x.adoption_date, firstSeen: now };
      added++;
    }
  }
}
// Храним полгода: этого хватает и для еженедельного списка, и для поиска закона о бюджете.
const cut = new Date(Date.now() - 183 * 864e5).toISOString();
for (const [k, v] of Object.entries(seen.acts)) if (v.firstSeen < cut) delete seen.acts[k];
// Казахские названия для ленты на главной: та же лента на казахском.
const KK = /[әғқңөұүһі]/i;
try {
  const d = await getJson(`/api/documents/latest-by-category?language=kaz`);
  for (const g of d?.groups || []) for (const x of g.documents || []) {
    const a = x.ngr && seen.acts[x.ngr];
    const kk = [x.title_kz, x.title_ru, x.title].find((t) => t && KK.test(t));
    if (a && kk && !a.titleKk) a.titleKk = kk;
  }
} catch (e) { console.log("казахские названия: " + e.message); }
seen.collectedAt = now;
writeJson(file, seen);
console.log(`новых актов: ${added}, всего в памяти: ${Object.keys(seen.acts).length} (${kzDate(now)})`);
