import { describe, expect, it } from "vitest";
import { compose, defaults, hasFlags, startData, toPlainText, withoutFlags } from "../src/core/doc";
import { NORMS, type Norm } from "../src/core/norms";
import { docxBuffer } from "../src/core/render/docx";
import { SPECS } from "../src/core/specs";
import { TEMPLATES, getTemplate } from "../src/core/templates";

const text = (id: string, over: Record<string, string> = {}) => {
  const t = getTemplate(id)!;
  return toPlainText(compose(t, { ...defaults(t), date: "2026-12-08", ...over }));
};

describe("цитаты норм в тексте", () => {
  it("у каждой спецификации есть правовое основание с цитатой", () => {
    for (const s of SPECS) {
      expect(s.basis?.length, s.doc).toBeGreaterThan(0);
      for (const id of s.basis!) {
        const n: Norm = NORMS[id];
        expect(n.cite, id).toBeTruthy();
        expect(n.quote, id).toBeTruthy();
      }
    }
  });
  it.each(SPECS.map((s) => s.doc))("%s: «В соответствии с … : «…»» и пометка «проверить»", (id) => {
    const t = text(id);
    expect(t).toMatch(/В соответствии со? (пп\. \d+\) )?(п\.|ч\.|ст\.) [^:]+: «[^»]+»\[\d+\] \[проверить\]/);
  });
  it("пометки убираются для чистовика, сноски остаются", async () => {
    const t = getTemplate("contracts-01")!;
    const doc = compose(t, { ...defaults(t), date: "2026-12-08" });
    expect(hasFlags(doc)).toBe(true);
    const clean = withoutFlags(doc);
    expect(hasFlags(clean)).toBe(false);
    expect(toPlainText(clean)).not.toContain("[проверить]");
    expect(toPlainText(clean)).toContain("п. 1 ст. 406 Гражданского кодекса Республики Казахстан");
    expect((await docxBuffer(clean)).subarray(0, 2).toString()).toBe("PK");
  });
});

describe("договоры", () => {
  it.each(SPECS.filter((s) => s.doc.startsWith("contracts-") && s.doc !== "contracts-15").map((s) => s.doc))("%s: разделы пронумерованы, есть реквизиты и подписи", (id) => {
    const t = text(id);
    expect(t).toMatch(/^1\. ПРЕДМЕТ/m);
    expect(t).toMatch(/^1\.1\. /m);
    expect(t).toMatch(/^\d+\. РЕКВИЗИТЫ И ПОДПИСИ СТОРОН/m);
    expect(t).toContain("______________");
    const s = SPECS.find((x) => x.doc === id)!;
    expect(t.includes("М. П.")).toBe(s.from.kind !== "person" || s.to?.kind !== "person");
    expect(t.length).toBeGreaterThan(2500);
  });
  it("купля-продажа: цена прописью, предоплата и форс-мажор", () => {
    const t = text("contracts-01");
    expect(t).toContain("12 850 000 (двенадцать миллионов восемьсот пятьдесят тысяч) теңге 00 тиын");
    expect(t).toContain("ОБСТОЯТЕЛЬСТВА НЕПРЕОДОЛИМОЙ СИЛЫ");
    expect(t).toContain("50 (пятьдесят) процентов");
  });
  it("приложения выводятся только если указаны", () => {
    expect(text("contracts-03")).not.toContain("Неотъемлемой частью");
    expect(text("contracts-03", { annexes: "спецификация (приложение № 1)" })).toContain("Неотъемлемой частью Договора являются: спецификация (приложение № 1).");
  });
});

describe("доверенности", () => {
  it("судебная: общие и специальные полномочия флажками", () => {
    const t = text("poa-02");
    expect(t).toContain("— знакомиться с материалами дела");
    expect(t).toContain("— полностью или частично отказываться от исковых требований");
    expect(t).not.toContain("— заключать мировое соглашение");
    expect(t).toContain("без права передоверия");
    expect(text("poa-02", { sSettle: "1", subst: "1" })).toContain("— заключать мировое соглашение");
    expect(text("poa-02", { subst: "1" })).toContain("с правом передоверия");
  });
  it("без полномочий — ошибка", () => {
    const t = getTemplate("poa-02")!;
    const d = { ...defaults(t) };
    for (const g of t.groups) for (const f of g.fields) if (f.type === "checkbox") d[f.key] = "";
    expect(t.validate(d).some((w) => w.level === "error" && w.text.includes("полномочия"))).toBe(true);
  });
  it("имущество: минимальная цена по желанию", () => {
    expect(text("poa-03")).toContain("— продать имущество за цену и на условиях по своему усмотрению;");
    expect(text("poa-03", { minPrice: "30000000" })).toContain("но не ниже 30 000 000 (тридцать миллионов) теңге 00 тиын");
  });
  it("автомобиль: без продажи — явный запрет", () => {
    expect(text("poa-04")).toContain("Права продажи, залога, дарения и снятия");
  });
});

describe("пустой старт анкеты", () => {
  it.each(TEMPLATES.map((t) => t.id))("%s: нет примерных данных, кроме флажков и даты", (id) => {
    const t = getTemplate(id)!;
    const d = startData(t);
    for (const g of t.groups)
      for (const f of g.fields) {
        if (f.type === "checkbox") continue;
        if (f.key === "date") continue;
        expect(d[f.key], `${id}.${f.key}`).toBe("");
      }
  });
  it("в документе значения полей помечены для правки на месте", () => {
    const t = getTemplate("contracts-01")!;
    const doc = compose(t, { ...defaults(t), date: "2026-12-08" });
    const runs = doc.blocks.flatMap((b) => (b.kind === "p" ? b.runs : []));
    expect(runs.some((r) => typeof r === "object" && "field" in r && r.field === "fromName")).toBe(true);
    expect(runs.some((r) => typeof r === "object" && "field" in r && r.field === "price")).toBe(true);
  });
});

describe("правило «цифры прописью» в примерах", () => {
  it.each(TEMPLATES.map((t) => t.id))("%s: в примере нет чисел без расшифровки", (id) => {
    const t = getTemplate(id)!;
    expect(t.validate({ ...defaults(t), date: "2026-12-08" }).filter((w) => w.text.includes("прописью"))).toEqual([]);
  });
  it("предупреждение срабатывает на «10 дней» и «5 лет», но не на «2026 года»", () => {
    const t = getTemplate("notices-01")!;
    const w = (v: string) => t.validate({ ...defaults(t), grounds: v }).some((x) => x.text.includes("Сроки"));
    expect(w("в течение 10 дней")).toBe(true);
    expect(w("сроком на 5 лет")).toBe(true);
    expect(w("за ноябрь 2026 года")).toBe(false);
    expect(w("в течение 10 (десяти) дней")).toBe(false);
    expect(w("5 рабочих мест")).toBe(false);
    expect(w("в 2 частях")).toBe(false);
    expect(w("5 рабочих дней")).toBe(true);
    expect(w("на 3 года")).toBe(true);
  });
});

describe("правка в документе", () => {
  it.each(TEMPLATES.map((t) => t.id))("%s: у каждого заполненного поля есть место в тексте", (id) => {
    const t = getTemplate(id)!;
    const d: Record<string, string> = { ...defaults(t), date: "2026-12-08" };
    const doc = compose(t, d);
    const runs = doc.blocks.flatMap((b) => (b.kind === "p" ? b.runs : b.kind === "address" ? b.lines.flat() : b.kind === "list" ? b.items.flat() : b.kind === "sign" ? b.left : []));
    const placed = new Set(runs.flatMap((r) => (typeof r === "object" && "field" in r && r.field ? [r.field] : [])));
    const missing = t.groups.flatMap((g) => g.fields).filter((f) => f.type !== "checkbox" && (d[f.key] ?? "").trim() && !placed.has(f.key)).map((f) => f.key);
    expect(missing).toEqual([]);
  });
});
