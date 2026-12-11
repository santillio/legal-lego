// Adilet Watcher: ежедневная сверка актов и цитат с adilet.zan.kz.
// Запуск: node scripts/adilet-watcher/check.mjs [папка-состояния]
// Пишет watcher-out/ (status.json, report.md, title.txt, changed) и правит рабочую копию, если нужна правка:
// src/core/norms.ts, src/core/mrp.ts, watcher/baseline.json, watcher/acts.json. В main ничего не пушит.
import fs from "node:fs";
import { BASE, htmlToLinesKk, splitArticlesKk, classifyChange, trimToQuote, fetchAct, htmlToLines, splitArticles, articleNo, quoteFound, bestLine, stripNumber, hash, diffLines, findMrp, kzDate, ruDate, num, closeBrowser } from "./lib.mjs";
import { P, readJson, writeJson, loadProject, editNorm, markActNorm, markKkQuote, readMrp, writeMrp } from "./project.mjs";

const STATE = process.argv[2] || "watcher-state";
const OUT = P("watcher-out");
fs.mkdirSync(OUT, { recursive: true });
const today = kzDate(new Date().toISOString());
const config = readJson(P("watcher/acts.json"));
const base = readJson(P("watcher/baseline.json"), null);
const bootstrap = !base;
const { NORMS, TEXT_KK, titles, docsByNorm } = await loadProject();

const ABBR = { gkG: "ГК", gkS: "ГК", gpk: "ГПК", appk: "АППК", upk: "УПК", uk: "УК", koap: "КоАП", tk: "ТК", kbs: "КоБС", nk: "НК" };
const actByName = {};
for (const a of config.acts) for (const n of a.normActs) actByName[n] = a.key;
const actKeyOf = (n) => {
  if (n.act === "Гражданский кодекс РК") return Number(articleNo(n.article)?.split("-")[0]) >= 406 ? "gkS" : "gkG";
  return actByName[n.act];
};

const cur = { checkedAt: today, acts: {}, norms: {} };
const problems = []; // ошибки робота: акт не найден, номер ведёт не туда
const revisions = []; // новые редакции актов
const fixes = []; // правки цитат и статей, в том числе пунктуация и написание (помечены «проверить»)
const editorial = []; // уточнены только кавычки, ё/е или пробелы: без пометки
const touched = []; // статья изменилась, цитата на месте
const lost = []; // акт утратил силу
const mrpNotes = [];
const parsed = {};
/** Новая цитата в стиле старой: без висящих «:»/«;», с «…» в конце, если старая была сокращена. */
const tidyQuote = (q, old) => {
  let s = q.replace(/[\s:;,.]+$/, "");
  if (/…\s*$/.test(old) && !s.endsWith("…")) s += " …";
  return s;
};

for (const a of config.acts) {
  let act;
  try {
    act = await fetchAct(a.ngr);
  } catch (e) {
    problems.push(`${a.key} (${a.ngr}): adilet не ответил — ${e.message.slice(0, 160)}`);
    if (base?.acts?.[a.key]) cur.acts[a.key] = base.acts[a.key];
    continue;
  }
  if (!act) { problems.push(`${a.key}: акта ${a.ngr} на adilet нет — проверьте номер в watcher/acts.json`); continue; }
  const name = `${act.title} ${act.officialName}`.toLowerCase();
  if (!name.includes(a.titleHas.toLowerCase())) {
    problems.push(`${a.key}: номер ${a.ngr} ведёт на «${act.title}», а ждали акт со словом «${a.titleHas}» — проверьте номер в watcher/acts.json`);
    continue;
  }
  cur.acts[a.key] = { ngr: a.ngr, title: act.title, revision: act.revision, status: act.status, isActual: act.isActual, url: act.url };
  const prev = base?.acts?.[a.key];
  if (prev && prev.revision !== act.revision) revisions.push({ key: a.key, title: act.title, url: act.url, from: prev.revision, to: act.revision });
  if (!act.isActual || ["lst", "del", "bak"].includes(act.status)) {
    lost.push({ key: a.key, title: act.title, url: act.url, status: act.status });
  }
  const lines = htmlToLines(act.html);
  parsed[a.key] = { lines, arts: splitArticles(lines), act };
  if (a.mrpYear) {
    const v = findMrp(lines);
    const known = readMrp()[a.mrpYear];
    if (!v) problems.push(`${a.key}: в тексте бюджета не нашёл МРП на ${a.mrpYear} год`);
    else if (v !== known) { writeMrp(a.mrpYear, v); mrpNotes.push(`МРП на ${a.mrpYear} год по закону ${act.title}: ${num(v)} теңге (было в конструкторе: ${known ?? "нет"}). Обновлено в src/core/mrp.ts.`); }
  }
}

// Бюджет на следующий год: ищем среди новых актов, которые собрал робот.
const seen = readJson(`${STATE}/seen.json`, { acts: {} }).acts;
const knownYears = Object.keys(readMrp()).map(Number);
for (const [ngr, s] of Object.entries(seen)) {
  const m = /О республиканском бюджете на (\d{4})/i.exec(s.title || "");
  if (!m || knownYears.includes(+m[1]) || config.acts.some((a) => a.ngr === ngr)) continue;
  try {
    const act = await fetchAct(ngr);
    const v = act && findMrp(htmlToLines(act.html));
    if (v) {
      writeMrp(+m[1], v);
      config.acts.push({ key: `budget${m[1]}`, ngr, titleHas: "бюджете", normActs: [], mrpYear: +m[1] });
      writeJson(P("watcher/acts.json"), config);
      mrpNotes.push(`Вышел закон «${act.title}»: МРП на ${m[1]} год — ${num(v)} теңге, действует с 01.01.${m[1]}. Добавлено в src/core/mrp.ts; до 01.01.${m[1]} расчёты идут по прежнему МРП.`);
    }
  } catch (e) { problems.push(`бюджет ${ngr}: ${e.message.slice(0, 120)}`); }
}

for (const n of Object.values(NORMS)) {
  const key = actKeyOf(n);
  const p = key && parsed[key];
  if (!p) continue;
  const lostAct = lost.find((l) => l.key === key);
  const no = articleNo(n.article);
  if (!no) {
    if (lostAct && n.status === "verified" && markActNorm(n.id, `акт утратил силу или не действует (статус ${lostAct.status})`)) fixes.push({ id: n.id, kind: "lost", key, reason: `акт «${lostAct.title}» не действует` });
    continue;
  }
  const art = p.arts[no];
  const lines = art?.lines || [];
  const text = lines.join("\n");
  const h = hash(text);
  cur.norms[n.id] = { act: key, article: no, title: art?.title || "", hash: h, lines };
  const prev = base?.norms?.[n.id];
  const textChanged = prev && prev.hash !== h;
  if (!n.quote) continue;
  if (art && quoteFound(n.quote, text)) {
    if (lostAct) { editNorm(n.id, { reason: `акт не действует (статус ${lostAct.status})` }); fixes.push({ id: n.id, kind: "lost", key, no, reason: `акт «${lostAct.title}» не действует` }); }
    else if (textChanged) touched.push({ id: n.id, key, no, prev: prev.lines, lines });
    continue;
  }
  // Цитаты в статье нет: ищем её в других статьях (перенумерация), иначе предлагаем ближайший абзац.
  const moved = Object.values(p.arts).find((x) => x.no !== no && quoteFound(n.quote, x.lines.join("\n")));
  if (moved) {
    const reason = `норма перенесена: ст. ${no} → ст. ${moved.no} (редакция ${ruDate(p.act.revision)})`;
    editNorm(n.id, { oldArticle: no, newArticle: moved.no, reason, was: n.was ?? `${n.article}` });
    cur.norms[n.id] = { act: key, article: moved.no, title: moved.title, hash: hash(moved.lines.join("\n")), lines: moved.lines };
    fixes.push({ id: n.id, kind: "moved", key, no, to: moved.no, reason, prev: prev?.lines, lines: moved.lines });
  } else if (art && lines.length) {
    const best = bestLine(n.quote, lines);
    const quote = tidyQuote(stripNumber(trimToQuote(best.line, n.quote)), n.quote);
    const cls = classifyChange(n.quote, quote);
    const pendingAlready = String(n.source || "").startsWith("Adilet Watcher");
    // Решение 09.12: пунктуация и написание слов тоже могут менять смысл («казнить нельзя помиловать»),
    // поэтому молча меняются только ё/е, кавычки и пробелы; всё остальное идёт юристу с пометкой «проверить».
    if (cls.kind === "same" && !pendingAlready) {
      const reason = `уточнены кавычки, ё/е или пробелы по редакции ${ruDate(p.act.revision)}`;
      editNorm(n.id, { quote, oldQuote: n.quote, reason, editorial: true });
      editorial.push({ id: n.id, key, no, notes: ["кавычки, ё/е или пробелы"], oldQuote: n.quote, quote });
    } else {
      const punct = cls.notes.includes("пунктуация"), spell = cls.notes.some((x) => x.startsWith("написание"));
      // В norms.ts и на сайте — общая формулировка; что именно поменялось (пунктуация, написание), видно юристу в PR.
      const what = cls.kind !== "editorial" ? null : punct && spell ? "изменены пунктуация и написание слова" : spell ? "изменено написание слова" : "изменена пунктуация";
      const reason = `текст ст. ${no} изменился (редакция ${ruDate(p.act.revision)}), цитата заменена — сверьте`;
      editNorm(n.id, { quote, oldQuote: n.quote, reason, was: n.was ?? n.quote });
      fixes.push({ id: n.id, kind: "quote", key, no, reason: what ? `${what}, ${reason}` : reason, oldQuote: n.quote, quote, score: best.score, prev: prev?.lines, lines, changes: cls.notes });
    }
  } else {
    const reason = `статьи ${no} нет в редакции ${ruDate(p.act.revision)}: исключена или перенумерована — найдите норму`;
    editNorm(n.id, { reason });
    fixes.push({ id: n.id, kind: "gone", key, no, reason, prev: prev?.lines, lines: [] });
  }
}

// ---------- казахские цитаты: сверка с официальным казахским текстом на adilet ----------
// Цитаты в src/core/kk/norms.ts взяты с adilet дословно (11.12.2026). Разошлась с текстом статьи — снимаем
// quoteCheckedKk («тексеру» в казахском документе) и показываем юристу статью; цитату робот не переписывает.
const fixesKk = []; // цитаты, которых больше нет в казахском тексте статьи
const touchedKk = []; // казахский текст статьи изменился, цитата на месте
cur.normsKk = {};
const kkKeys = new Set();
for (const n of Object.values(NORMS)) if (TEXT_KK[n.id]?.[1] && articleNo(n.article) && parsed[actKeyOf(n)]) kkKeys.add(actKeyOf(n));
const parsedKk = {};
for (const key of kkKeys) {
  const ngr = config.acts.find((x) => x.key === key).ngr;
  try {
    const act = await fetchAct(ngr, "kaz");
    if (act?.html) parsedKk[key] = { arts: splitArticlesKk(htmlToLinesKk(act.html)), revision: act.revision, url: `${BASE}/kaz/docs/${ngr}` };
    else problems.push(`${key}: на adilet нет казахского текста акта ${ngr}`);
  } catch (e) {
    problems.push(`${key} (${ngr}, каз.): adilet не ответил — ${e.message.slice(0, 160)}`);
  }
}
for (const n of Object.values(NORMS)) {
  const q = TEXT_KK[n.id]?.[1];
  if (!q || !articleNo(n.article)) continue;
  const key = actKeyOf(n);
  const p = parsedKk[key];
  const prev = base?.normsKk?.[n.id];
  if (!p) { if (prev) cur.normsKk[n.id] = prev; continue; }
  const no = cur.norms[n.id]?.article || articleNo(n.article); // если русская норма переехала, казахская — туда же
  const art = p.arts[no];
  const lines = art?.lines || [];
  const h = hash(lines.join("\n"));
  cur.normsKk[n.id] = { act: key, article: no, hash: h, lines };
  if (art && quoteFound(q, lines.join("\n"))) {
    if (prev && prev.hash !== h) touchedKk.push({ id: n.id, key, no, url: p.url, prev: prev.lines, lines });
    continue;
  }
  const marked = markKkQuote(n.id);
  if (!marked && prev && prev.hash === h) continue; // уже ждёт юриста, текст с тех пор не менялся
  fixesKk.push({ id: n.id, key, no, url: p.url, revision: p.revision, quote: q, prev: prev?.lines, lines, gone: !art });
}
await closeBrowser();

// Где ещё упоминаются изменённые статьи: гайды и каталог (там правит юрист).
const guides = fs.readFileSync(P("src/core/guides.ts"), "utf8").split("\n");
const registry = fs.readFileSync(P("src/core/registry.json"), "utf8").split("\n");
function mentions(key, no) {
  const ab = ABBR[key];
  if (!ab || !no) return [];
  const re = new RegExp(`(${ab}[^\\n]{0,40}?ст\\.\\s*${no.replace("-", "\\-")}(?![\\d-])|ст\\.\\s*${no.replace("-", "\\-")}(?![\\d-])\\s*(?:${ab})\\b)`);
  const hits = [];
  for (const [f, ls] of [["src/core/guides.ts", guides], ["src/core/registry.json", registry]]) ls.forEach((l, i) => { if (re.test(l)) hits.push(`${f}:${i + 1}`); });
  return hits;
}

const changed = bootstrap || revisions.length || fixes.length || editorial.length || touched.length || fixesKk.length || touchedKk.length || mrpNotes.length || lost.length;
const nextBase = { checkedAt: today, acts: { ...(base?.acts || {}), ...cur.acts }, norms: { ...(base?.norms || {}), ...cur.norms }, normsKk: { ...(base?.normsKk || {}), ...cur.normsKk } };
if (changed) writeJson(P("watcher/baseline.json"), nextBase);

// ---------- отчёт (описание pull request) ----------
const actTitle = (k) => cur.acts[k]?.title || nextBase.acts[k]?.title || k;
const actUrl = (k) => cur.acts[k]?.url || `https://adilet.zan.kz/rus/docs/${config.acts.find((a) => a.key === k)?.ngr}`;
const docsOf = (id) => (docsByNorm[id] || []).map((d) => `${d} «${titles[d] || d}»`);
const block = (lines) => "```diff\n" + lines.join("\n").slice(0, 6000) + "\n```";
const cite = (id) => NORMS[id].cite || `${NORMS[id].act}, ${NORMS[id].article}`;
const md = [];
const quotes = Object.values(NORMS).filter((n) => n.quote).length;
const okQuotes = quotes - fixes.filter((f) => f.kind !== "lost").length;
md.push(bootstrap ? `# Adilet Watcher: базовая сверка с adilet.zan.kz, ${ruDate(today)}` : `# Adilet Watcher: изменения в актах, ${ruDate(today)}`);
md.push("");
md.push(`Проверено актов: ${num(Object.keys(cur.acts).length)} из ${num(config.acts.length)}. Цитат в шаблонах: ${num(quotes)}, дословно совпадают с действующей редакцией: ${num(okQuotes)}.`);
md.push("");
md.push("**Робот ничего не вливает сам.** Всё, что он поменял, в документах помечено «проверить». Посмотрите вкладку Files changed, сверьте по ссылкам на adilet и нажмите Merge, если согласны. Не согласны — закройте pull request, робот предложит заново при следующем изменении.");
if (bootstrap) md.push("", "Это первый запуск: робот запомнил действующие редакции (watcher/baseline.json). Дальше он сравнивает каждый день с ними и пишет только о новых изменениях.");
if (revisions.length) {
  md.push("", "## Новые редакции актов", "", "| Акт | Была редакция | Стала | Ссылка |", "|---|---|---|---|");
  for (const r of revisions) md.push(`| ${r.title} | ${ruDate(r.from)} | ${ruDate(r.to)} | [adilet](${r.url}) |`);
}
if (lost.length) {
  md.push("", "## Акты не действуют", "");
  for (const l of lost) md.push(`- [${l.title}](${l.url}): статус на adilet «${l.status}». Нормы этого акта помечены «проверить».`);
}
if (fixes.length) {
  md.push("", "## Что робот поправил (помечено «проверить»)", "");
  for (const f of fixes) {
    md.push(`### ${f.id}: ${cite(f.id)}`, "", `- Причина: ${f.reason}.`, `- Акт: [${actTitle(f.key)}](${actUrl(f.key)})`);
    const d = docsOf(f.id);
    if (d.length) md.push(`- Документы: ${d.join(", ")}`);
    const m = mentions(f.key, f.no);
    if (m.length) md.push(`- Ещё упоминается (правит юрист): ${m.join(", ")}`);
    if (f.changes?.length) md.push(`- Что поменялось по словам: ${f.changes.join("; ").slice(0, 600)}`);
    if (f.kind === "quote") md.push("", "Цитата было / стало:", block(["- " + f.oldQuote, "+ " + f.quote]), "Казахскую цитату (src/core/kk/norms.ts) робот сверяет отдельно, с казахским текстом на adilet: если разошлась и она, она ниже, в разделе про казахские цитаты.");
    if (f.prev && f.lines) md.push("", "<details><summary>Текст статьи: было / стало</summary>", "", block(diffLines(f.prev, f.lines)), "</details>");
    else if (f.lines?.length) md.push("", "<details><summary>Текст статьи сейчас</summary>", "", block(f.lines.map((l) => "  " + l)), "</details>");
    md.push("");
  }
}
if (editorial.length) {
  md.push("", "## Уточнены кавычки, ё/е или пробелы (без пометки «проверить»)", "", "Слова и знаки препинания те же: робот заменил цитату официальным текстом и не помечает её для юриста.", "");
  for (const e of editorial) md.push(`- **${e.id}**, ${cite(e.id)}: ${e.notes.join(", ")}.`, "", block(["- " + e.oldQuote, "+ " + e.quote]), "");
}
if (touched.length) {
  md.push("", "## Статьи изменились, цитата на месте", "", "Робот текст не менял: цитата дословно стоит в новой редакции. Проверьте, не поменялся ли смысл нормы для шаблона.", "");
  for (const t of touched) {
    md.push(`### ${t.id}: ${cite(t.id)}`);
    const d = docsOf(t.id);
    if (d.length) md.push(`Документы: ${d.join(", ")}`);
    md.push("", block(diffLines(t.prev, t.lines)), "");
  }
}
if (fixesKk.length) {
  md.push("", "## Казахские цитаты разошлись с текстом на adilet (помечено «тексеру»)", "", "Цитату робот не переписывал: возьмите нужный фрагмент казахского текста статьи по ссылке и замените её в src/core/kk/norms.ts дословно.", "");
  for (const f of fixesKk) {
    md.push(`### ${f.id}: ${cite(f.id)}`, "", `- ${f.gone ? `Статьи ${f.no} нет в казахском тексте редакции ${ruDate(f.revision)}` : `Цитаты нет в казахском тексте ст. ${f.no} (редакция ${ruDate(f.revision)})`}.`, `- Акт: [${actTitle(f.key)}, каз.](${f.url})`);
    const d = docsOf(f.id);
    if (d.length) md.push(`- Документы: ${d.join(", ")}`);
    md.push("", "Цитата сейчас:", block(["  " + f.quote]));
    if (f.prev && f.lines.length) md.push("", "<details><summary>Казахский текст статьи: было / стало</summary>", "", block(diffLines(f.prev, f.lines)), "</details>");
    else if (f.lines.length) md.push("", "<details><summary>Казахский текст статьи сейчас</summary>", "", block(f.lines.map((l) => "  " + l)), "</details>");
    md.push("");
  }
}
if (touchedKk.length) {
  md.push("", "## Казахский текст статей изменился, цитата на месте", "");
  for (const t of touchedKk) md.push(`### ${t.id}: ${cite(t.id)}`, "", block(diffLines(t.prev, t.lines)), "");
}
if (mrpNotes.length) md.push("", "## МРП", "", ...mrpNotes.map((x) => `- ${x}`));
if (problems.length) md.push("", "## Что робот не смог проверить", "", ...problems.map((x) => `- ${x}`));
let report = md.join("\n");
if (report.length > 60000) report = report.slice(0, 60000) + "\n\n…описание обрезано: полный отчёт в файле watcher/reports/" + today + ".md";
fs.writeFileSync(`${OUT}/report.md`, report);
if (changed) { fs.mkdirSync(P("watcher/reports"), { recursive: true }); fs.writeFileSync(P(`watcher/reports/${today}.md`), md.join("\n")); }
fs.writeFileSync(`${OUT}/title.txt`, bootstrap ? "Adilet Watcher: базовая сверка с adilet.zan.kz" : `Adilet Watcher: ${revisions.length ? revisions.map((r) => r.title).slice(0, 2).join(", ") + (revisions.length > 2 ? " и др." : "") : "правки норм"} (${ruDate(today)})`);
fs.writeFileSync(`${OUT}/changed`, changed ? "1" : "0");

// ---------- состояние для значка на сайте ----------
const prevStatus = readJson(`${STATE}/status.json`, { events: [] });
const events = [
  ...revisions.map((r) => ({ date: today, ngr: config.acts.find((a) => a.key === r.key)?.ngr, title: r.title, rev: r.to, kind: "revision" })),
  ...lost.map((l) => ({ date: today, ngr: config.acts.find((a) => a.key === l.key)?.ngr, title: l.title, kind: "lost" })),
  ...prevStatus.events,
].slice(0, 12);
// Для ленты на главной: что робот сделал сегодня, по актам.
const stamp = new Date(Date.now() + 5 * 3600e3).toISOString().slice(11, 16); // по Астане
const byKey = (list) => list.reduce((m, x) => ((m[x.key] ??= []).push(x), m), {});
const news = [
  // Замена кавычек, ё/е и пробелов — внутренняя кухня, в сводку для пользователей не идёт.
  ...Object.entries(byKey(fixes.filter((f) => f.kind !== "lost"))).map(([key, l]) => ({ id: `watch:${today}:${key}:check`, kind: "check", date: today, time: stamp, act: key, norms: l.map((x) => x.id), url: actUrl(key) })),
];
writeJson(`${OUT}/status.json`, {
  updatedAt: new Date().toISOString(),
  checkedAt: today,
  acts: config.acts.length,
  actsOk: Object.keys(cur.acts).length,
  quotes,
  quotesOk: okQuotes,
  flagged: Object.values(NORMS).filter((n) => String(n.source || "").startsWith("Adilet Watcher")).length + fixes.length,
  problems: problems.length,
  pr: prevStatus.pr || null,
  events,
  news,
});
console.log(report.slice(0, 4000));
console.log(`\nchanged=${changed ? 1 : 0} acts=${Object.keys(cur.acts).length}/${config.acts.length} fixes=${fixes.length} revisions=${revisions.length} problems=${problems.length}`);
