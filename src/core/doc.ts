import { parseISO, todayISO } from "./dates";
import type { Block, DocModel, FormData, Run, Template } from "./types";
import type { NormId } from "./norms";

/** Значение поля или пометка «не заполнено». */
export function val(d: FormData, key: string, label: string): Run {
  const v = (d[key] ?? "").trim();
  return v ? v : { blank: label };
}

export function dateOr(d: FormData, key: string): Date | null {
  return parseISO(d[key]);
}

/** Начальные значения: примеры из шаблона, пустые даты — сегодня. */
export function defaults(t: Template): FormData {
  const out: FormData = {};
  for (const g of t.groups)
    for (const f of g.fields) out[f.key] = f.example ?? (f.type === "date" ? todayISO() : "");
  return out;
}

export function emptyData(t: Template): FormData {
  const out: FormData = {};
  for (const g of t.groups) for (const f of g.fields) out[f.key] = "";
  return out;
}

/** Собирает документ и нумерует сноски по порядку появления. */
export function compose(t: Template, d: FormData): DocModel {
  const blocks: Block[] = t.build(d);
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
  return { blocks, norms };
}

/** Плоский текст документа (для копирования и тестов). */
export function toPlainText(doc: DocModel): string {
  const run = (r: Run): string => {
    if (typeof r === "string") return r;
    if ("text" in r) return r.text;
    if ("blank" in r) return `[${r.blank}]`;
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

export function hasBlanks(doc: DocModel): boolean {
  return JSON.stringify(doc.blocks).includes('"blank"');
}
