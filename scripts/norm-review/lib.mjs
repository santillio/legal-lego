// Сверка норм юристом: применение решений к src/core/norms.ts и src/core/kk/norms.ts.
// Чистые функции над текстом файлов (без диска и сети): их гоняет tests/review.test.ts.
// Формат решений пишет страница /review (src/core/review.ts): { id, lang: "ru"|"kk", action: "ok"|"fix", text?, note? }.

export const REVIEW_MARK = "<!-- norm-review -->";

export function parseIssue(body) {
  if (!String(body || "").includes(REVIEW_MARK)) return [];
  const m = /```json\s*([\s\S]*?)```/.exec(body);
  if (!m) return [];
  const j = JSON.parse(m[1]);
  return Array.isArray(j?.decisions) ? j.decisions : [];
}

const STR = String.raw`"(?:[^"\\]|\\.)*"`;
const ruDate = (iso) => iso.split("-").reverse().join(".");
/** Текст юриста: без переносов строк и лишних пробелов, без кавычек-ёлочек вокруг всей цитаты. */
export const tidy = (s) => String(s ?? "").replace(/\s+/g, " ").trim().replace(/^«([^«»]*)»$/, "$1").replace(/^"([^"]*)"$/, "$1");

const isPending = (n, lang) =>
  lang === "kk" ? !!n.quote && !n.quoteCheckedKk : n.status === "unverified" || (!!n.quote && !n.quoteChecked);

/** Свойство в объекте-литерале строки: заменить, если есть, иначе вставить первым. */
function setProp(obj, key, value, append = false) {
  const re = new RegExp(`\\b${key}: (?:${STR}|true|false)`);
  if (re.test(obj)) return obj.replace(re, () => `${key}: ${value}`);
  if (!obj) return `${key}: ${value}`;
  return append ? `${obj}, ${key}: ${value}` : `${key}: ${value}, ${obj}`;
}
const dropProp = (obj, key) => obj.replace(new RegExp(`\\b${key}: (?:${STR}|true|false)(?:, )?`), "").replace(/, $/, "");

/**
 * Правит «хвост» строки нормы — объект с полями поверх значений по умолчанию.
 *  - gk("id", "ст.", "суть", "цитата"[, { … }]),
 *  - a("id", { … }),
 *  - { id: "id", act: …, status: … },   (акт целиком)
 */
function editProps(line, n, fn, quote = n.quote) {
  if (/^ {2}\w+: gk\(/.test(line)) {
    const q = JSON.stringify(quote);
    const at = line.indexOf(q);
    if (at < 0) throw new Error(`${n.id}: не нашёл цитату в строке`);
    const head = line.slice(0, at + q.length), tail = line.slice(at + q.length);
    const m = /^(?:, \{ (.*) \})?\),$/.exec(tail);
    if (!m) throw new Error(`${n.id}: неизвестный формат строки gk(…)`);
    const obj = fn(m[1] ?? "");
    return obj ? `${head}, { ${obj} }),` : `${head}),`;
  }
  const a = new RegExp(`^( {2}\\w+: a\\("\\w+", \\{ )(.*)( \\}\\),)$`).exec(line);
  if (a) return a[1] + fn(a[2]) + a[3];
  const b = /^( {2}\w+: \{ )(.*)( \},)$/.exec(line);
  if (b) return b[1] + fn(b[2]) + b[3];
  throw new Error(`${n.id}: неизвестный формат строки`);
}

/**
 * Применить решения. files = { norms, kk } — тексты файлов; NORMS — нормы из текущего norms.ts.
 * Возвращает новые тексты, список применённых и пропущенных решений (с причиной).
 */
export function applyDecisions(files, decisions, NORMS, { today, ref = "" } = {}) {
  let norms = files.norms.split("\n");
  let kk = files.kk.split("\n");
  const applied = [], skipped = [], notes = [];
  const source = JSON.stringify(`Сверено юристом с adilet.zan.kz ${ruDate(today)}${ref ? ` (${ref})` : ""}`);
  const seen = new Set();

  for (const raw of decisions) {
    const d = { id: String(raw?.id ?? ""), lang: raw?.lang === "kk" ? "kk" : "ru", action: raw?.action === "fix" ? "fix" : raw?.action === "ok" ? "ok" : null, text: tidy(raw?.text), note: tidy(raw?.note).slice(0, 500) };
    const n = NORMS[d.id];
    const key = `${d.id}:${d.lang}`;
    if (!n) { skipped.push({ ...d, why: "нет такой нормы" }); continue; }
    if (!d.action) { skipped.push({ ...d, why: "непонятное решение" }); continue; }
    if (d.action === "fix" && !d.text) { skipped.push({ ...d, why: "пустой исправленный текст" }); continue; }
    if (seen.has(key)) { skipped.push({ ...d, why: "повтор" }); continue; }
    if (!isPending(n, d.lang)) { skipped.push({ ...d, why: "уже сверено" }); continue; }
    seen.add(key);
    const i = norms.findIndex((l) => l.startsWith(`  ${d.id}: `));
    if (i < 0) { skipped.push({ ...d, why: "строка нормы не найдена" }); continue; }
    let line = norms[i];
    let before;

    if (d.lang === "kk") {
      const j = kk.findIndex((l) => l.startsWith(`  ${d.id}: [`));
      if (j < 0) { skipped.push({ ...d, why: "нет казахского текста" }); continue; }
      const arr = JSON.parse(kk[j].replace(/^ {2}\w+: /, "").replace(/,$/, ""));
      before = arr[1];
      if (d.action === "fix") {
        if (d.text === before) d.action = "ok";
        else { arr[1] = d.text; kk[j] = `  ${d.id}: ${JSON.stringify(arr)},`; }
      }
      line = editProps(line, n, (o) => setProp(o, "quoteCheckedKk", "true"));
    } else if (n.quote) {
      before = n.quote;
      if (d.action === "fix" && d.text !== n.quote) {
        const q = JSON.stringify(n.quote);
        if (line.split(q).length !== 2) { skipped.push({ ...d, why: "цитата в строке не найдена" }); continue; }
        line = line.replace(q, () => JSON.stringify(d.text));
      } else d.action = "ok";
      line = editProps(line, n, (o) => {
        let x = dropProp(dropProp(o, "quoteChecked"), "was");
        x = setProp(x, "source", source);
        x = setProp(x, "verifiedAt", JSON.stringify(today));
        return x;
      }, d.action === "fix" ? d.text : n.quote);
    } else {
      // Акт целиком: статья не указана, цитаты нет.
      before = n.act;
      if (d.action === "fix" && d.text !== n.act) {
        line = line.replace(`act: ${JSON.stringify(n.act)}`, () => `act: ${JSON.stringify(d.text)}`);
        const j = kk.findIndex((l) => l.startsWith(`  ${JSON.stringify(n.act)}: [`));
        const used = Object.values(NORMS).filter((x) => x.act === n.act).length;
        if (j >= 0 && used === 1) kk[j] = kk[j].replace(JSON.stringify(n.act), () => JSON.stringify(d.text));
        else if (j >= 0) kk.splice(j + 1, 0, kk[j].replace(JSON.stringify(n.act), () => JSON.stringify(d.text)));
        notes.push(`${d.text}: казахское название акта осталось прежним, его нужно перевести заново (src/core/kk/norms.ts, ACTS_KK).`);
      } else d.action = "ok";
      line = editProps(line, n, (o) => {
        let x = o.replace(/status: "unverified"/, 'status: "verified"');
        x = setProp(x, "verifiedAt", JSON.stringify(today), true);
        x = setProp(x, "source", source, true);
        return x;
      });
    }
    norms[i] = line;
    applied.push({ ...d, cite: n.cite ?? (n.article ? `${n.act}, ${n.article}` : n.act), before });
  }
  return { norms: norms.join("\n"), kk: kk.join("\n"), applied, skipped, notes };
}

/** Текст pull request для пользователя: что сверено, что исправлено (было → стало). */
export function prBody({ applied, skipped, notes }, { issue, tests }) {
  const md = [];
  md.push(`Решения юриста из issue #${issue}. После Merge пометки «проверить» у этих норм исчезнут с сайта и из документов.`, "");
  const ok = applied.filter((a) => a.action === "ok"), fix = applied.filter((a) => a.action === "fix");
  if (ok.length) {
    md.push(`### Сверено (${ok.length})`, "");
    for (const a of ok) md.push(`- ${a.lang === "kk" ? "ҚАЗ · " : ""}${a.cite}${a.note ? ` — ${a.note}` : ""}`);
    md.push("");
  }
  if (fix.length) {
    md.push(`### Исправлено (${fix.length})`, "");
    for (const a of fix) {
      md.push(`**${a.lang === "kk" ? "ҚАЗ · " : ""}${a.cite}**${a.note ? ` — ${a.note}` : ""}`, "", "Было:", "> " + (a.before ?? ""), "", "Стало:", "> " + a.text, "");
    }
  }
  if (skipped.length) {
    md.push(`### Не применено (${skipped.length})`, "");
    for (const s of skipped) md.push(`- ${s.id} (${s.lang}): ${s.why}`);
    md.push("");
  }
  if (notes.length) md.push("### Нужно доделать", "", ...notes.map((x) => `- ${x}`), "");
  md.push("---", tests ? "Автотесты на этой правке: прошли." : "Автотесты на этой правке: **упали**, смотрите запуск в Actions.", "", `Closes #${issue}`);
  return md.join("\n");
}
