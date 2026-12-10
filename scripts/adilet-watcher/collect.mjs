// Adilet Watcher: копит новые акты из открытой ленты adilet «последние акты по видам».
// Лента отдаёт по 5 (пять) свежих актов каждого вида, поэтому робот читает её каждые 4 (четыре) часа.
// Запуск: node scripts/adilet-watcher/collect.mjs <папка-состояния>
import { getJson, kzDate, NetworkError } from "./lib.mjs";
import { readJson, writeJson } from "./project.mjs";

const STATE = process.argv[2] || "watcher-state";
const file = `${STATE}/seen.json`;
const seen = readJson(file, { acts: {}, lastIssue: null });
const now = new Date().toISOString();
let added = 0;
// adilet иногда не отвечает по сети. Один пропущенный сбор не страшен: лента держит по 5 актов каждого вида,
// следующий запуск через 4 часа их подберёт. Поэтому сбой сети — предупреждение, а не красный запуск.
// Если adilet молчит 6 (шесть) сборов подряд (сутки) — запуск падает, чтобы это заметили.
const MAX_MISSES = 6;
let d;
try {
  d = await getJson(`/api/documents/latest-by-category?language=rus`);
} catch (e) {
  if (!(e instanceof NetworkError)) throw e;
  seen.misses = (seen.misses || 0) + 1;
  seen.lastMiss = { at: now, error: e.message.slice(0, 300) };
  writeJson(file, seen);
  const msg = `adilet не ответил (${seen.misses} из ${MAX_MISSES} сборов подряд): ${e.message}`;
  if (seen.misses >= MAX_MISSES) { console.log(`::error::${msg}`); process.exit(1); }
  console.log(`::warning::${msg}. Сбор пропущен, следующий запуск подберёт новые акты.`);
  process.exit(0);
}
seen.misses = 0;
{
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
