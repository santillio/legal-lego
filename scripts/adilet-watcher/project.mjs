// Adilet Watcher: доступ к данным проекта (нормы, документы) и правки файлов.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createRequire } from "node:module";
import { build } from "esbuild";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
export const P = (...a) => path.join(ROOT, ...a);
export const readJson = (f, def) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : def);
export const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 1) + "\n"); };

/** Нормы и спецификации документов из TypeScript-исходников (собираются esbuild во временный файл). */
export async function loadProject() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "watcher-"));
  const entry = path.join(tmp, "entry.ts");
  fs.writeFileSync(entry, `export { NORMS } from ${JSON.stringify(P("src/core/norms"))};\nexport { SPECS } from ${JSON.stringify(P("src/core/specs"))};\nexport { TEXT_KK } from ${JSON.stringify(P("src/core/kk/norms"))};\n`);
  const out = path.join(tmp, "bundle.cjs");
  await build({ entryPoints: [entry], bundle: true, platform: "node", format: "cjs", outfile: out, logLevel: "warning" });
  const { NORMS, SPECS, TEXT_KK } = createRequire(import.meta.url)(out);
  const registry = readJson(P("src/core/registry.json"), { docs: [] });
  const titles = Object.fromEntries(registry.docs.map((d) => [d.id, d.title]));
  const docsByNorm = {};
  for (const s of SPECS) for (const id of s.basis || []) (docsByNorm[id] ??= new Set()).add(s.doc);
  return { NORMS, SPECS, TEXT_KK, titles, docsByNorm: Object.fromEntries(Object.entries(docsByNorm).map(([k, v]) => [k, [...v].sort()])) };
}

const NORMS_TS = () => P("src/core/norms.ts");

/** Правка строки нормы в norms.ts: новая цитата, новый номер статьи, пометка «проверить». */
export function editNorm(id, { quote, oldQuote, oldArticle, newArticle, reason, was, editorial }) {
  const file = NORMS_TS();
  const lines = fs.readFileSync(file, "utf8").split("\n");
  const i = lines.findIndex((l) => l.startsWith(`  ${id}: `));
  if (i < 0) throw new Error(`norms.ts: нет строки нормы ${id}`);
  let l = lines[i];
  if (quote && oldQuote && quote !== oldQuote) {
    const from = JSON.stringify(oldQuote);
    if (!l.includes(from)) throw new Error(`norms.ts: у ${id} не найдена цитата для замены`);
    l = l.replace(from, () => JSON.stringify(quote));
  }
  if (newArticle && oldArticle && newArticle !== oldArticle) l = l.split(`ст. ${oldArticle}`).join(`ст. ${newArticle}`);
  if (editorial) {
    // Правка без смысла (кавычки, ё/е, пробелы): цитата заменяется официальным текстом, пометки «проверить» нет.
    const note = JSON.stringify(`Текст сверен с adilet.zan.kz; ${reason}`);
    if (/^ {2}\w+: gk\(/.test(l)) l = l.includes(", { ") ? l.replace(/source: "[^"]*"/, () => `source: ${note}`) : l.replace(/\),$/, `, { source: ${note} }),`);
    else l = /a\("\w+", \{ source: /.test(l) ? l.replace(/source: "[^"]*"/, () => `source: ${note}`) : l.replace(/a\("(\w+)", \{ /, (m) => `${m}source: ${note}, `);
    lines[i] = l;
    fs.writeFileSync(file, lines.join("\n"));
    return;
  }
  const src = JSON.stringify(`Adilet Watcher: ${reason}`);
  if (/^ {2}\w+: gk\(/.test(l)) {
    if (l.includes(", { quoteChecked: false")) l = l.replace(/source: "[^"]*"/, () => `source: ${src}`);
    else l = l.replace(/\),$/, `, { quoteChecked: false, source: ${src} }),`);
  } else if (/^ {2}\w+: a\("\w+", \{ /.test(l)) {
    if (l.includes("quoteChecked: false")) l = l.replace(/source: "[^"]*"/, () => `source: ${src}`);
    else l = l.replace(/a\("(\w+)", \{ /, (m) => `${m}quoteChecked: false, source: ${src}, `);
  } else throw new Error(`norms.ts: неизвестный формат строки ${id}`);
  // «Было» — текст до первой правки робота: если юрист ещё не сверил, прежнее «было» не затирается.
  if (was && !/[{,] was: "/.test(l)) l = l.replace("quoteChecked: false, ", () => `quoteChecked: false, was: ${JSON.stringify(was)}, `);
  lines[i] = l;
  fs.writeFileSync(file, lines.join("\n"));
}

/**
 * Казахская цитата больше не стоит дословно в казахском тексте статьи: снимаем quoteCheckedKk,
 * в казахском документе появляется «тексеру». Саму цитату робот не переписывает: казахский порядок слов
 * не даёт подобрать замену так же надёжно, как русскую; новую цитату берёт юрист из текста на adilet.
 */
export function markKkQuote(id) {
  const file = NORMS_TS();
  const lines = fs.readFileSync(file, "utf8").split("\n");
  const i = lines.findIndex((l) => l.startsWith(`  ${id}: `));
  if (i < 0 || !lines[i].includes("quoteCheckedKk: true")) return false;
  lines[i] = lines[i].replace(", { quoteCheckedKk: true })", ")").replace("{ quoteCheckedKk: true, ", "{ ").replace(", quoteCheckedKk: true", "").replace("quoteCheckedKk: true, ", "");
  fs.writeFileSync(file, lines.join("\n"));
  return true;
}

/** Пометка «проверить» для нормы без цитаты (акт утратил силу и т. п.): статус unverified. */
export function markActNorm(id, reason) {
  const file = NORMS_TS();
  const lines = fs.readFileSync(file, "utf8").split("\n");
  const i = lines.findIndex((l) => l.startsWith(`  ${id}: { id: "${id}"`));
  if (i < 0) return false;
  lines[i] = lines[i].replace(/status: "verified", verifiedAt: "[^"]*", source: "[^"]*"/, `status: "unverified", source: ${JSON.stringify("Adilet Watcher: " + reason)}`);
  fs.writeFileSync(file, lines.join("\n"));
  return true;
}

/** МРП по годам в src/core/mrp.ts. */
export function readMrp() {
  const t = fs.readFileSync(P("src/core/mrp.ts"), "utf8");
  const body = /MRP_BY_YEAR[^{]*\{([^}]*)\}/.exec(t)[1];
  return Object.fromEntries([...body.matchAll(/(\d{4}):\s*([\d_]+)/g)].map((m) => [m[1], Number(m[2].replace(/_/g, ""))]));
}
export function writeMrp(year, value) {
  const f = P("src/core/mrp.ts");
  const t = fs.readFileSync(f, "utf8");
  const cur = { ...readMrp(), [year]: value };
  const body = Object.keys(cur).sort().map((y) => `${y}: ${cur[y]}`).join(", ");
  fs.writeFileSync(f, t.replace(/(MRP_BY_YEAR[^{]*\{)[^}]*(\})/, `$1 ${body} $2`));
}
