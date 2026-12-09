/**
 * Грамматика собранных документов (ревью v2, PROD-4): все шаблоны × все виды на данных-примерах.
 * Ловит то, что юрист заметит первым: «приобрёл(а)», «Е. С..», абзац со строчной буквы,
 * «в течение 3 (три) рабочих дня» вместо «3 (трёх) рабочих дней».
 */
import { describe, expect, it } from "vitest";
import { compose, defaults, toPlainText } from "../src/core/doc";
import { declineName, partyGender } from "../src/core/decline";
import { countWordsGen, decimalWordsGen, moneyWordsGen, wordsGen } from "../src/core/numbers";
import { TEMPLATES, TEMPLATES_KK } from "../src/core/templates";
import type { Run, Template } from "../src/core/types";

const runText = (rs: Run[]) => rs.map((r) => (typeof r === "string" ? r : "text" in r ? r.text : "blank" in r ? `[${r.blank}]` : "")).join("").trim();

function renders(list: Template[]) {
  return list.flatMap((t) => {
    const vs = t.groups.flatMap((g) => g.fields).find((f) => f.key === "variant")?.options?.map((o) => o.value) ?? [""];
    return vs.map((v) => [t.id + (v ? `/${v}` : ""), compose(t, { ...defaults(t), date: "2026-12-08", ...(v ? { variant: v } : {}) })] as const);
  });
}

const NOM = "(?:один|одна|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|[а-яё]+надцать|двадцать|тридцать|сорок|пятьдесят|шестьдесят|семьдесят|восемьдесят|девяносто|сто|двести|триста|четыреста|[а-яё]+сот)";
const NOM_AFTER = new RegExp(`(?:в течение|не более|не менее|не свыше|свыше)\\s+[\\d\\s]+\\(${NOM}(?=[\\s)])`, "i");

describe.each(renders(TEMPLATES))("RU %s", (_id, doc) => {
  const text = toPlainText(doc);
  it("нет неразрешённых форм рода «(а)», «(ая)», «(ая, ое)»", () => {
    expect(text.match(/[а-яё]\((?:а|ая|ое|ла|о)(?:[,)])/gi) ?? []).toEqual([]);
  });
  it("нет двойной точки", () => expect(text.match(/[^.]\.\.(?!\.)/g) ?? []).toEqual([]));
  it("после «в течение», «не более» число в родительном падеже", () => expect(text.match(NOM_AFTER)?.[0]).toBeUndefined());
  it("абзацы и пункты-предложения начинаются с заглавной", () => {
    for (const b of doc.blocks) {
      if (b.kind === "p") expect(runText(b.runs)).not.toMatch(/^\p{Ll}(?!\.)/u);
      if (b.kind === "list") for (const it of b.items) {
        const s = runText(it);
        if (/[.!?]$/.test(s)) expect(s).not.toMatch(/^\p{Ll}/u);
      }
    }
  });
});

describe.each(renders(TEMPLATES_KK))("KK %s", (_id, doc) => {
  it("нет двойной точки и абзацев со строчной", () => {
    expect(toPlainText(doc).match(/[^.]\.\.(?!\.)/g) ?? []).toEqual([]);
    for (const b of doc.blocks) if (b.kind === "p") expect(runText(b.runs)).not.toMatch(/^\p{Ll}(?!\.)/u);
  });
});

describe("родительный падеж чисел", () => {
  it.each([
    ["1", "одного"], ["3", "трёх"], ["10", "десяти"], ["21", "двадцати одного"], ["40", "сорока"], ["90", "девяноста"],
    ["100", "ста"], ["250", "двухсот пятидесяти"], ["1500", "одной тысячи пятисот"], ["2000000", "двух миллионов"],
  ])("%s → %s", (n, w) => expect(wordsGen(n)).toBe(w));
  it("с единицами", () => {
    expect(countWordsGen("3", ["рабочего дня", "рабочих дней", "рабочих дней"])).toBe("3 (трёх) рабочих дней");
    expect(countWordsGen("1", ["месяца", "месяцев", "месяцев"])).toBe("1 (одного) месяца");
    expect(countWordsGen("21", ["календарного дня", "календарных дней", "календарных дней"])).toBe("21 (двадцати одного) календарного дня");
  });
  it("деньги и проценты", () => {
    expect(moneyWordsGen("3200000")).toBe("3 200 000 (трёх миллионов двухсот тысяч) теңге 00 тиын");
    expect(decimalWordsGen("10")).toBe("10 (десяти)");
    expect(decimalWordsGen("0,1")).toBe("0,1 (ноля целых одной десятой)");
  });
});

describe("род и падеж сторон", () => {
  it.each([
    ["ТОО «Алтын Сауда»", "n"], ["АО «Банк»", "n"], ["Сейтказина Динара Маратовна", "f"], ["Ахметов Ерлан Серикович", "m"],
    ["ИП Сейтказина Динара Маратовна", "f"], ["Компания «Альфа»", "f"], ["Ахметов Алихан Ерланович, 12.04.2017 г. р.", "m"],
  ])("%s → %s", (name, g) => expect(partyGender(name)).toBe(g));
  it("винительный: «уполномочиваю Жумабекова Ерлана Сериковича», «Сейтказину Динару Маратовну»", () => {
    expect(declineName("Жумабеков Ерлан Серикович", "acc")).toBe("Жумабекова Ерлана Сериковича");
    expect(declineName("Сейтказина Динара Маратовна", "acc")).toBe("Сейтказину Динару Маратовну");
  });
  it("ФИО с датой рождения склоняется до запятой", () => {
    expect(declineName("Ахметов Алихан Ерланович, 12.04.2017 г. р.", "gen")).toBe("Ахметова Алихана Ерлановича, 12.04.2017 г. р.");
  });
});
