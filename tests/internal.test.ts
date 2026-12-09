import { describe, expect, it } from "vitest";
import { compose, defaults, hasBlanks, toPlainText } from "../src/core/doc";
import { INTERNAL } from "../src/core/specs/internal";
import { getTemplate } from "../src/core/templates";

/** Внутренние документы ТОО: текст без «(а)», числа после «в течение / не более / не позднее» в родительном падеже. */
const cases = INTERNAL.flatMap((s) => (s.variant?.options ?? [{ value: "" }]).flatMap((o) => (["ru", "kk"] as const).map((lang) => [`${lang} ${s.doc}${o.value ? ` ${o.value}` : ""}`, s.doc, o.value, lang] as const)));

const render = (id: string, variant: string, lang: "ru" | "kk", over: Record<string, string> = {}) => {
  const t = getTemplate(id, lang)!;
  const d = { ...defaults(t), date: "2026-12-08", ...(variant ? { variant } : {}), ...over };
  const doc = compose(t, d);
  return { t, d, doc, text: toPlainText(doc) };
};

describe("внутренние документы ТОО", () => {
  it.each(cases)("%s: заполнен, без родовых скобок и двойных точек, пункты пронумерованы", (_, id, variant, lang) => {
    const { t, d, doc, text } = render(id, variant, lang);
    expect(t.lang ?? "ru").toBe(lang);
    expect(hasBlanks(doc)).toBe(false);
    expect(text).not.toMatch(/\((а|ая|ое|ла|ой)\)|\.\./);
    expect(text).toMatch(/^1\.1\. /m);
    expect(t.validate(d).filter((w) => w.level === "error")).toEqual([]);
    if (lang === "ru") {
      // «в течение 3 (три) дней» — ошибка: после этих слов нужен родительный падеж.
      const bad = text.match(/(в течение|не более|не позднее|не менее)( чем)? \d[\d\s]* \((один|два|три|четыре|пять|шесть|семь|восемь|девять|десять|\S*дцать|сорок|сто)\)/g);
      expect(bad).toBeNull();
      expect(text).toMatch(/В соответствии со? (пп\. \d+\) )?(п\. \d+ )?ст\. \d+/);
    }
  });

  it("исполнительный орган: срок полномочий больше 5 (пяти) лет — ошибка", () => {
    const { t, d } = render("corporate-13", "exec", "ru", { execTerm: "6" });
    expect(t.validate(d).some((w) => w.level === "error" && w.text.includes("5 (пяти) лет"))).toBe(true);
  });

  it("общее собрание: кворум по закону и заочное голосование по флажку", () => {
    const on = render("corporate-13", "ga", "ru").text;
    expect(on).toContain("более чем половиной от общего числа голосов");
    expect(on).toContain("заочным голосованием (опросным путём)");
    const off = render("corporate-13", "ga", "ru", { absentee: "" }).text;
    expect(off).toContain("заочное голосование настоящим Положением не предусмотрено");
  });

  it("оплата труда: аванс только по флажку, премия с процентами прописью", () => {
    expect(render("corporate-15", "", "ru").text).toContain("в размере, который составляет 40 (сорок) процентов должностного оклада");
    expect(render("corporate-15", "", "ru", { advance: "" }).text).not.toContain("Аванс за первую половину");
    expect(render("corporate-15", "", "ru").text).toContain("не может превышать 30 (тридцать) процентов");
  });

  it("гриф утверждения без номера не оставляет пустого «№»", () => {
    const { text } = render("corporate-16", "", "ru", { approvalNo: "" });
    expect(text).toContain("Утверждено: приказ директора от 08.12.2026.");
  });
});
