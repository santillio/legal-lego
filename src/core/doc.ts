import { todayISO } from "./dates";
import type { Block, DocModel, FormData, Run, Template } from "./types";
import type { NormId } from "./norms";
import { declineName, type Case } from "./decline";

/** Условие вида "key:a|b": значение поля key — одно из a, b. */
export function matchWhen(d: FormData, when?: string): boolean {
  if (!when) return true;
  const [key, vals] = when.split(":");
  return vals.split("|").includes(d[key] ?? "");
}

/** Значение поля или пометка «не заполнено». c — падеж для ФИО («от Иванова»). */
export function val(d: FormData, key: string, label: string, c?: Case): Run {
  const v = (d[key] ?? "").trim();
  if (!v) return { blank: label, field: key };
  if (c) {
    const declined = declineName(v, c, d[key.replace(/Name$/, "Id")]);
    if (declined !== v) return { text: declined, field: key, own: "case" };
  }
  return { text: v, field: key };
}

/** Ключ ручной правки одного места документа: правка «только здесь» не меняет анкету. */
export const overrideKey = (occ: string) => `here:${occ}`;

/** Начальные значения: примеры из шаблона, пустые даты — сегодня. */
export function defaults(t: Template): FormData {
  const out: FormData = {};
  for (const g of t.groups)
    for (const f of g.fields) out[f.key] = f.example ?? (f.type === "date" ? todayISO() : f.type === "select" ? f.options?.[0]?.value ?? "" : "");
  return out;
}

/** Старт анкеты: все поля пустые (с подсказками), дата — сегодня. */
export function startData(t: Template): FormData {
  const out = emptyData(t);
  if ("date" in out) out.date = todayISO();
  // Флажки (полномочия, опции) — это не данные лица: оставляем типовой набор.
  for (const g of t.groups) for (const f of g.fields) if (f.type === "checkbox") out[f.key] = f.example ?? "";
  // Вид документа: первый вариант.
  for (const g of t.groups) for (const f of g.fields) if (f.type === "select") out[f.key] = f.options?.[0]?.value ?? "";
  return out;
}

export function emptyData(t: Template): FormData {
  const out: FormData = {};
  for (const g of t.groups) for (const f of g.fields) out[f.key] = "";
  return out;
}

/**
 * Нумерует места каждого поля по порядку («fromName#0», «fromName#1») и подставляет ручные правки «только здесь».
 * Номер места меняется, только если выше по тексту появится или исчезнет ещё одно место того же поля.
 */
function placeOccurrences(b: Block, d: FormData, seen: Map<string, number>): Block {
  const fix = (rs: Run[]): Run[] =>
    rs.map((r) => {
      if (typeof r !== "object" || !("text" in r) || !r.field) return r;
      const n = seen.get(r.field) ?? 0;
      seen.set(r.field, n + 1);
      const occ = `${r.field}#${n}`;
      const here = (d[overrideKey(occ)] ?? "").trim();
      return here ? { ...r, text: here, occ, own: "here" as const } : { ...r, occ };
    });
  switch (b.kind) {
    case "p": return { ...b, runs: fix(b.runs) };
    case "address": return { ...b, lines: b.lines.map(fix) };
    case "list": return { ...b, items: b.items.map(fix) };
    case "sign": return { ...b, left: fix(b.left) };
    default: return b;
  }
}

const textOf = (r: Run) => (typeof r === "string" ? r : "text" in r ? r.text : null);
const withText = (r: Run, text: string): Run => (typeof r === "string" ? text : { ...(r as { text: string }), text });
/** Не поднимать букву: сокращения и адреса в начале строки («г. Алматы, …»). */
const KEEP_LOWER = /^(г\.|ул\.|пр\.|д\.|кв\.|тел\.|e-mail|www\.|https?:)/i;

/**
 * Чистка строки после подстановки значений (ревью v2, SYS-7, SYS-8):
 *  - «Ахметов Е. С.» + «.» шаблона → одна точка;
 *  - cap: первая буква строки — заглавная, даже если поле введено со строчной («приказом № 45-к…»).
 */
export function tidyRuns(runs: Run[], cap: boolean): Run[] {
  const out = [...runs];
  for (let i = 1; i < out.length; i++) {
    const next = textOf(out[i]);
    if (!next?.startsWith(".") || next.startsWith("..")) continue;
    // Предыдущий кусок с текстом (сноски и пометки между ними не мешают: «Е. С.[1].» не трогаем).
    const prev = textOf(out[i - 1]);
    if (prev && /\.$/.test(prev) && !/\.\.$/.test(prev)) out[i] = withText(out[i], next.slice(1));
  }
  if (cap) {
    const i = out.findIndex((r) => (textOf(r) ?? "").trim() !== "" || (typeof r === "object" && "blank" in r));
    const first = i >= 0 ? textOf(out[i]) : null;
    if (first) {
      const lead = first.match(/^\s*/)![0];
      const rest = first.slice(lead.length);
      if (!KEEP_LOWER.test(rest) && /^\p{Ll}/u.test(rest)) out[i] = withText(out[i], lead + rest.charAt(0).toUpperCase() + rest.slice(1));
    }
  }
  return out;
}

/** Предложение (заканчивается точкой) — начинается с заглавной; пункты перечня через «;» не трогаем. */
const endsSentence = (rs: Run[]) => /[.!?»)]\s*$/.test(rs.map((r) => textOf(r) ?? "").join("").trim()) && !/;\s*$/.test(rs.map((r) => textOf(r) ?? "").join(""));

function tidyBlock(b: Block): Block {
  switch (b.kind) {
    case "p": return { ...b, runs: tidyRuns(b.runs, true) };
    case "list": return { ...b, items: b.items.map((it) => tidyRuns(it, endsSentence(it))) };
    case "address": return { ...b, lines: b.lines.map((l) => tidyRuns(l, false)) };
    case "sign": return { ...b, left: tidyRuns(b.left, false) };
    default: return b;
  }
}

/** Собирает документ и нумерует сноски по порядку появления. */
export function compose(t: Template, d: FormData): DocModel {
  const seen = new Map<string, number>();
  const blocks: Block[] = t.build(d).map((b) => tidyBlock(placeOccurrences(b, d, seen)));
  const norms: NormId[] = [];
  const visit = (runs: Run[]) => {
    for (const r of runs) if (typeof r === "object" && "norm" in r && !norms.includes(r.norm)) norms.push(r.norm);
  };
  for (const b of blocks) {
    if (b.kind === "p") visit(b.runs);
    else if (b.kind === "address") b.lines.forEach(visit);
    else if (b.kind === "list") b.items.forEach(visit);
    else if (b.kind === "sign") visit(b.left);
  }
  return { lang: t.lang ?? "ru", blocks, norms };
}

/** Плоский текст документа (для копирования и тестов). */
export function toPlainText(doc: DocModel): string {
  const run = (r: Run): string => {
    if (typeof r === "string") return r;
    if ("text" in r) return r.text;
    if ("blank" in r) return `[${r.blank}]`;
    if ("flag" in r) return ` [${r.flag}]`;
    return `[${doc.norms.indexOf(r.norm) + 1}]`;
  };
  const line = (rs: Run[]) => rs.map(run).join("");
  return doc.blocks
    .map((b) => {
      switch (b.kind) {
        case "address": return b.lines.map(line).join("\n");
        case "title": return b.lines.join("\n");
        case "p": return line(b.runs);
        case "list": return b.items.map((it, i) => `${b.ordered ? `${i + 1}.` : "—"} ${line(it)}`).join("\n");
        case "sign": return `${line(b.left)}    ${b.right}`;
      }
    })
    .join("\n\n");
}

/** Есть ли в документе run, подходящий под условие (по всем видам блоков). */
function someRun(doc: DocModel, test: (r: Run) => boolean): boolean {
  return doc.blocks.some((b) =>
    b.kind === "p" ? b.runs.some(test) : b.kind === "address" ? b.lines.some((l) => l.some(test)) : b.kind === "list" ? b.items.some((l) => l.some(test)) : b.kind === "sign" ? b.left.some(test) : false,
  );
}

export function hasBlanks(doc: DocModel): boolean {
  return someRun(doc, (r) => typeof r === "object" && "blank" in r);
}

/** Подписи незаполненных мест документа, без повторов, в порядке появления. */
export function blankLabels(doc: DocModel): string[] {
  const out = new Set<string>();
  someRun(doc, (r) => {
    if (typeof r === "object" && "blank" in r) out.add(r.blank);
    return false;
  });
  return [...out];
}

/** Документ без служебных пометок «проверить» (для чистовой выгрузки). */
export function withoutFlags(doc: DocModel): DocModel {
  const f = (rs: Run[]) => rs.filter((r) => !(typeof r === "object" && "flag" in r));
  const blocks = doc.blocks.map((b): Block => {
    switch (b.kind) {
      case "p": return { ...b, runs: f(b.runs) };
      case "address": return { ...b, lines: b.lines.map(f) };
      case "list": return { ...b, items: b.items.map(f) };
      case "sign": return { ...b, left: f(b.left) };
      default: return b;
    }
  });
  return { ...doc, blocks };
}

export function hasFlags(doc: DocModel): boolean {
  return someRun(doc, (r) => typeof r === "object" && "flag" in r);
}
