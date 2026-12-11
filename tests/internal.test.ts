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
      expect(text).toMatch(/В соответствии со? (пп\. \d+\) )?(ч\. \d+ )?(п\. [\d-]+ )?ст\. \d+/);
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

  it("правила трудового распорядка: шестидневка по флажку, сверхурочные и сроки взыскания по ТК", () => {
    const five = render("corporate-20", "", "ru").text;
    expect(five).toContain("пятидневная рабочая неделя");
    expect(five).toContain("12 (двенадцати) часов в месяц");
    expect(five).toContain("не позднее 1 (одного) месяца со дня обнаружения проступка");
    expect(render("corporate-20", "", "ru", { sixDay: "1" }).text).toContain("шестидневная рабочая неделя");
    expect(render("corporate-20", "", "ru", { extraLeave: "" }).text).not.toContain("дополнительный оплачиваемый");
  });

  it("учётная политика: текст выручки зависит от стандарта", () => {
    expect(render("corporate-21", "sme", "ru").text).toContain("значительные риски и выгоды");
    expect(render("corporate-21", "ifrs", "ru").text).toContain("контроля над товарами");
    expect(render("corporate-21", "ifrs", "ru").text).not.toContain("МСП");
  });

  it("охрана труда: сроки расследования и сообщения по ст. 187–189 ТК", () => {
    const t = render("corporate-22", "accident", "ru").text;
    expect(t).toContain("10 (десять) рабочих дней со дня создания комиссии");
    expect(t).toContain("в течение 24 (двадцати четырёх) часов");
    expect(t).toContain("не позднее 3 (трёх) рабочих дней");
    expect(t).not.toContain("инструктаж проводится с периодичностью");
  });

  it("ПОД/ФТ: подозрительная операция — до проведения, хранение не менее 5 лет", () => {
    const t = render("corporate-23", "", "ru").text;
    expect(t).toContain("до её проведения");
    expect(t).toContain("не менее 5 (пяти) лет");
    expect(t).toContain("более 25 (двадцати пяти) процентов");
  });

  it("дивиденды: выплата позже месяца — ошибка, резерв по флажку поля", () => {
    const { t, d } = render("corporate-24", "", "ru", { divPayDays: "45" });
    expect(t.validate(d).some((w) => w.level === "error" && w.text.includes("одного месяца"))).toBe(true);
    expect(render("corporate-24", "", "ru", { divReserve: "" }).text).not.toContain("резервный капитал, размер");
    expect(render("corporate-24", "", "ru").text).toContain("до полной оплаты всего уставного капитала");
  });

  it("сделки: порог 51 % и уставной лимит только если задан; аффилиированные — 10 календарных дней", () => {
    const large = render("corporate-25", "large", "ru").text;
    expect(large).toContain("51 (пятьдесят один) и более процентов");
    expect(render("corporate-25", "large", "ru", { largeLimit: "" }).text).not.toContain("В соответствии с уставом согласие");
    expect(render("corporate-25", "interest", "ru").text).toContain("в течение 10 (десяти) календарных дней");
  });

  it("трудовые: дистанционка с компенсацией по полю, комиссия предупреждает о месячном сроке, инструкция со списком обязанностей", () => {
    expect(render("corporate-28", "", "ru", { rmComp: "" }).text).not.toContain("компенсация, размер");
    const { t, d } = render("corporate-30", "", "ru", { dcDays: "25" });
    expect(t.validate(d).some((w) => w.level === "warning" && w.text.includes("месячный срок"))).toBe(true);
    const jd = render("corporate-32", "", "ru").text;
    expect(jd).toMatch(/^1\. Поиск и привлечение клиентов/m);
    expect(render("corporate-32", "", "ru", { jdRights: "" }).text).not.toContain("также вправе");
    expect(render("corporate-33", "", "ru").text).toContain("подпунктом 4) пункта 1 статьи 52 Кодекса");
  });

  it("информация и комплаенс: часы инцидента прописью, санкционная проверка ссылается на ст. 13, подарки с лимитом", () => {
    expect(render("corporate-34", "", "ru").text).toContain("2 (два) ч с момента обнаружения");
    expect(render("corporate-39", "", "ru").text).toContain("статьёй 13 Закона");
    expect(render("corporate-37", "", "ru").text).toMatch(/не превышает 30 000 \(тридцать тысяч\) теңге/);
    expect(render("corporate-39", "kk", "kk").text).toContain("13-бабының 1-1-тармағына");
  });

  it("финансы и структура: порог закупки меньше конкурса, филиал и представительство по виду, ст. 43 ГК", () => {
    const { t, d } = render("corporate-40", "", "ru", { prSmall: "5 000 000", prTender: "1 000 000" });
    expect(t.validate(d).some((w) => w.level === "error" && w.text.includes("меньше порога конкурса"))).toBe(true);
    const ok = render("corporate-40", "", "ru");
    expect(ok.t.validate(ok.d).some((w) => w.text.includes("меньше порога конкурса"))).toBe(false);
    const br = render("corporate-44", "branch", "ru").text;
    const rep = render("corporate-44", "rep", "ru").text;
    expect(br).toContain("Филиалы и представительства не являются юридическими лицами");
    expect(br).toMatch(/филиал/i);
    expect(rep).toMatch(/представительств/i);
    expect(rep).not.toBe(br);
    expect(render("corporate-41", "", "ru").text).toMatch(/\(\S/);
  });
});
