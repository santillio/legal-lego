// Adilet Watcher: еженедельный список новых актов, под которые могут понадобиться шаблоны.
// Пишет watcher-out/issue.md и issue-title.txt; отмечает в состоянии дату выпуска.
import fs from "node:fs";
import { kzDate, ruDate, num } from "./lib.mjs";
import { P, readJson, writeJson } from "./project.mjs";

const STATE = process.argv[2] || "watcher-state";
const OUT = P("watcher-out");
fs.mkdirSync(OUT, { recursive: true });
const seen = readJson(`${STATE}/seen.json`, { acts: {} });
const config = readJson(P("watcher/acts.json"));
const since = seen.lastIssue || new Date(Date.now() - 7 * 864e5).toISOString();
const fresh = Object.entries(seen.acts).filter(([, a]) => a.firstSeen > since);

// Темы конструктора: акт с такими словами в названии может затронуть шаблоны или потребовать новый.
const THEMES = /кодекс|граждан|процесс|суд|нотари|исполнительн|банкрот|потребител|трудов|занятост|брак|семь|алимент|наслед|недвижим|регистрац|госпошлин|государственн(ая|ой) пошлин|обращени|государственных услуг|закуп|персональн|доверен|договор|адвокат|юридическ|медиац|арбитраж|жилищ|аренд|залог|кредит|банк|страхов|административн|правонарушени|документооборот|электронн|цифров|налог|бюджет|земел|товарищест|акционер|предприним|лиценз|разрешени/i;
const ours = config.acts.map((a) => a.titleHas.toLowerCase());
const amends = (t) => /о внесении изменений|о внесении изменения|о признании утратившим/i.test(t);
const touchesOurs = (t) => ours.some((w) => w.length > 4 && t.toLowerCase().includes(w));
const ORDER = ["Конституционный Закон", "Кодекс", "Закон", "Указ", "Постановление правительства", "Акт Министерства или ведомства"];
const rows = fresh
  .map(([ngr, a]) => ({ ngr, ...a, hot: touchesOurs(a.title || ""), theme: THEMES.test(a.title || "") }))
  .filter((a) => a.cat !== "G") // решения акиматов — местные, в отдельный список не тянем
  .sort((x, y) => (ORDER.indexOf(x.type) + 99) % 99 - (ORDER.indexOf(y.type) + 99) % 99 || String(y.adopted).localeCompare(String(x.adopted)));

const line = (a) => `- [ ] [${a.title}](https://adilet.zan.kz/rus/docs/${a.ngr}) — ${a.type}, принят ${ruDate(a.adopted)}${a.hot ? " · **затрагивает акт, на который ссылаются шаблоны**" : ""}`;
const hot = rows.filter((a) => a.hot || (a.theme && !amends(a.title)));
const rest = rows.filter((a) => !hot.includes(a));
const from = ruDate(kzDate(since)), to = ruDate(kzDate(new Date().toISOString()));
const md = [
  `Новые акты на adilet.zan.kz с ${from} по ${to}: ${num(rows.length)}. Под темы конструктора подходят ${num(hot.length)}.`,
  "",
  "Отметьте галочкой, если под акт нужен новый шаблон или правка, и напишите в проект, какой документ сделать.",
  "",
  "## Могут понадобиться шаблоны",
  "",
  ...(hot.length ? hot.map(line) : ["Ничего по темам конструктора за неделю."]),
  "",
  `<details><summary>Остальные акты (${rest.length})</summary>`,
  "",
  ...rest.map(line),
  "</details>",
  "",
  "Откуда список: открытая лента adilet «последние акты по видам», робот читает её каждые 4 (четыре) часа. Нормативные постановления Верховного Суда в эту ленту не попадают: изменения тех, что уже в реестре, робот видит при ежедневной сверке.",
];
fs.writeFileSync(`${OUT}/issue.md`, md.join("\n"));
fs.writeFileSync(`${OUT}/issue-title.txt`, `Adilet Watcher: новые акты ${from}–${to}`);
seen.lastIssue = new Date().toISOString();
writeJson(`${STATE}/seen.json`, seen);
console.log(md.slice(0, 12).join("\n"));
