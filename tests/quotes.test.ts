import { describe, expect, it } from "vitest";
import { compose, defaults, hasFlags, matchWhen, startData, toPlainText, withoutFlags } from "../src/core/doc";
import { missing } from "../src/core/i18n";
import { NORMS, type Norm } from "../src/core/norms";
import { docxBuffer } from "../src/core/render/docx";
import { SPECS } from "../src/core/specs";
import { TEMPLATES, TEMPLATES_KK, getTemplate } from "../src/core/templates";

/** Норма, которую Adilet Watcher поправил по новой редакции: до проверки юристом у неё пометка «проверить». */
const byWatcher = (n: Norm) => String(n.source ?? "").startsWith("Adilet Watcher");
const watcherDocs = new Set(SPECS.filter((s) => s.basis?.some((id) => byWatcher(NORMS[id]))).map((s) => s.doc));

const text = (id: string, over: Record<string, string> = {}) => {
  const t = getTemplate(id)!;
  return toPlainText(compose(t, { ...defaults(t), date: "2026-12-08", ...over }));
};

/**
 * Документы без цитаты-основания (ревью v2, SYS-9): общая норма (ст. 272 ГК, ч. 1 ст. 8 ГПК, права акционера)
 * была не по предмету. Профильную статью ещё не сверили — пока только сноски на акт. Сверили — убрать отсюда.
 */
const NO_BASIS = new Set(["applications-08", "applications-09", "complaints-02", "complaints-12", "criminal-08", "corporate-04"]);

describe("цитаты норм в тексте", () => {
  it("у каждой спецификации есть правовое основание с цитатой", () => {
    for (const s of SPECS) {
      if (NO_BASIS.has(s.doc)) { expect(s.basis ?? [], s.doc).toEqual([]); continue; }
      expect(s.basis?.length, s.doc).toBeGreaterThan(0);
      for (const id of s.basis!) {
        const n: Norm = NORMS[id];
        expect(n.cite, id).toBeTruthy();
        expect(n.quote, id).toBeTruthy();
      }
    }
  });
  it.each(SPECS.map((s) => s.doc).filter((d) => !NO_BASIS.has(d)))("%s: «В соответствии с … : «…»», сверенная цитата без пометки", (id) => {
    const t = text(id);
    expect(t).toMatch(/В соответствии со? (пп\. \d+\) )?(п\.|ч\.|ст\.) [^:]+: «[^»]+»\[\d+\]/);
    if (watcherDocs.has(id)) expect(t).toMatch(/«[^»]+»\[\d+\] \[проверить\]/);
    else expect(t).not.toMatch(/«[^»]+»\[\d+\] \[проверить\]/);
  });
  it("все нормы с цитатой сверены: статус, дата, источник", () => {
    for (const n of Object.values(NORMS) as Norm[]) {
      if (!n.quote) continue;
      expect(n.status, n.id).toBe("verified");
      // Правка робота ждёт юриста: цитата не сверена, источник — Adilet Watcher.
      expect(n.quoteChecked, n.id).toBe(!byWatcher(n));
      expect(n.source, n.id).toBeTruthy();
    }
  });
  it("пометки убираются для чистовика, сноски остаются", async () => {
    // Пометку ставим руками: после приёмки всех норм юристом (11.12.2026) в шаблонах может не остаться ни одной.
    const t = TEMPLATES_KK.find((x) => x.id === "contracts-01")!;
    const base = compose(t, { ...defaults(t), date: "2026-12-08" });
    const at = base.blocks.findIndex((b) => b.kind === "p");
    const doc = { ...base, blocks: base.blocks.map((b, i) => (i === at && b.kind === "p" ? { ...b, runs: [...b.runs, { flag: "тексеру" }] } : b)) };
    expect(hasFlags(doc)).toBe(true);
    const clean = withoutFlags(doc);
    expect(hasFlags(clean)).toBe(false);
    expect(toPlainText(clean)).not.toContain("[тексеру]");
    expect(toPlainText(clean)).toContain("Азаматтық кодексінің 406-бабының 1-тармағына");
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
        if (f.type === "checkbox" || f.type === "select") continue;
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
  // Для составных документов — по каждому виду: видимые поля есть в тексте, скрытые — нет.
  const cases = [...TEMPLATES, ...TEMPLATES_KK].flatMap((t) => {
    const sel = t.groups.flatMap((g) => g.fields).find((f) => f.type === "select");
    return (sel?.options ?? [{ value: "" }]).map((o) => [`${t.lang ?? "ru"} ${t.id}${o.value ? ` ${o.value}` : ""}`, t, o.value] as const);
  });
  it.each(cases)("%s: у каждого заполненного поля есть место в тексте", (_, t, variant) => {
    const d: Record<string, string> = { ...defaults(t), date: "2026-12-08", ...(variant ? { variant } : {}) };
    const doc = compose(t, d);
    const runs = doc.blocks.flatMap((b) => (b.kind === "p" ? b.runs : b.kind === "address" ? b.lines.flat() : b.kind === "list" ? b.items.flat() : b.kind === "sign" ? b.left : []));
    const placed = new Set(runs.flatMap((r) => (typeof r === "object" && "field" in r && r.field ? [r.field] : [])));
    const fields = (t.groupsFor?.(d) ?? t.groups).flatMap((g) => g.fields).filter((f) => f.type !== "checkbox" && f.type !== "select");
    const missing = fields.filter((f) => matchWhen(d, f.when) && (d[f.key] ?? "").trim() && !placed.has(f.key)).map((f) => f.key);
    expect(missing).toEqual([]);
    const leaked = fields.filter((f) => !matchWhen(d, f.when) && placed.has(f.key)).map((f) => f.key);
    expect(leaked).toEqual([]);
    // Пустых мест с подписью другого вида и сырой разметки «@вид» в тексте нет.
    expect(toPlainText(doc)).not.toMatch(/(^|\n)@[\w|]+ /);
  });
});

describe("составные документы", () => {
  const variantSpecs = SPECS.filter((s) => s.variant);
  it("документы со списком в названии разделены на виды", () => {
    expect(variantSpecs.length).toBeGreaterThanOrEqual(23);
  });
  it.each(variantSpecs.flatMap((s) => s.variant!.options.map((o) => [`${s.doc} ${o.value}`, s, o.value] as const)))("%s: в документе только нормы своего вида", (_, s, v) => {
    const t = getTemplate(s.doc)!;
    const doc = compose(t, { ...defaults(t), date: "2026-12-08", variant: v });
    const own = new Set(s.variant!.options.find((o) => o.value === v)!.basis ?? s.basis ?? []);
    const foreign = s.variant!.options.filter((o) => o.value !== v).flatMap((o) => o.basis ?? []).filter((id) => !own.has(id));
    for (const id of own) expect(doc.norms, `${s.doc} ${v}: нет ${id}`).toContain(id);
    for (const id of foreign) expect(doc.norms, `${s.doc} ${v}: лишняя ${id}`).not.toContain(id);
    const title = doc.blocks.find((b) => b.kind === "title");
    expect(title && "lines" in title ? title.lines : []).toEqual(s.variant!.options.find((o) => o.value === v)!.heading ?? s.heading);
  });
  it("заполненное поле другого вида не попадает в текст", () => {
    const t = getTemplate("applications-11")!;
    const plain = toPlainText(compose(t, { ...defaults(t), variant: "dismiss", leaveKind: "учебный" }));
    expect(plain).not.toMatch(/учебный|отпуск продолжительностью/);
    expect(plain).toMatch(/расторгнуть со мной трудовой договор/);
  });
  it("валидатор не требует полей другого вида", () => {
    const t = getTemplate("applications-11")!;
    const d = { ...startData(t), variant: "dismiss", fromName: "Иванов Иван Иванович", toName: "ТОО «А»", position: "юрист", lastDay: "2027-01-31", date: "2026-12-08" };
    expect(t.validate(d).filter((w) => /обязательных/.test(w.text))).toEqual([]);
  });
  it("переводы анкет: все подписи составных документов есть в словаре", () => {

    for (const t of TEMPLATES_KK) {
      const sel = t.groups.flatMap((g) => g.fields).find((f) => f.type === "select");
      for (const o of sel?.options ?? [{ value: "" }]) {
        const d = { ...defaults(t), variant: o.value };
        t.groupsFor?.(d);
        t.validate(d);
        compose(t, d);
      }
    }
    expect([...missing]).toEqual([]);
  });
});

describe("Adilet Watcher: нормы на проверке", () => {
  it("у каждой правки робота есть «было», причина, ссылка на adilet и перевод причины", async () => {
    const { watcherPending, reasonKk } = await import("../src/core/watcher");
    for (const lang of ["ru", "kk"] as const) {
      for (const p of watcherPending(lang)) {
        expect(p.was, p.id).toBeTruthy();
        expect(p.url, p.id).toMatch(/^https:\/\/adilet\.zan\.kz\/(rus|kaz)\/docs\//);
        if (lang === "kk") expect(p.reason, p.id).not.toMatch(/изменился|перенесена|нет в редакции|не действует/);
      }
    }
    expect(reasonKk("норма перенесена: ст. 8 → ст. 9 (редакция 01.01.2027)")).toBe("норма ауыстырылды: 8-бап → 9-бап (01.01.2027 редакциясы)");
  });
});

describe("Adilet Watcher: пословное «было/стало»", () => {
  it("подсвечивает только изменённые слова", async () => {
    const { wordDiff } = await import("../src/core/watcher");
    const d = wordDiff("одна сторона (заимодатель) передает", "одна сторона (займодатель) передает");
    expect(d.was.filter((p) => p.changed).map((p) => p.text)).toEqual(["(заимодатель)"]);
    expect(d.now.filter((p) => p.changed).map((p) => p.text)).toEqual(["(займодатель)"]);
    expect(d.now.map((p) => p.text).join("")).toBe("одна сторона (займодатель) передает");
  });
});

describe("цена на кассе выше ценника (claims-18)", () => {
  it("переплата считается сама, прописью", () => {
    const t = text("claims-18", { tagSum: "3000", paidSum: "4120.50" });
    expect(t).toContain("Переплата составляет 1 120 (одна тысяча сто двадцать) теңге 50 тиын");
    expect(text("claims-18", { refused: "" })).not.toContain("продавец отказался");
  });
  it("переплаты нет — ошибка, в тексте пустое место, а не ноль", () => {
    const t = getTemplate("claims-18")!;
    const d = { ...defaults(t), tagSum: "5000", paidSum: "5000" };
    expect(t.validate(d).some((w) => w.level === "error" && w.text.includes("переплаты нет"))).toBe(true);
    expect(toPlainText(compose(t, d))).toContain("[переплата]");
  });
});
