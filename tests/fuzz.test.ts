/**
 * Фазз-тесты: любой ввод в числовые и датовые поля не роняет документ.
 * Повод — 09.12.2026 страница /d/claims-17 упала, когда пользователь вводил разные суммы.
 */
import { describe, expect, it } from "vitest";
import { compose, defaults, toPlainText } from "../src/core/doc";
import { canSpell, countWords, dateWords, dateWordsKk, decimalWords, moneyWords, words } from "../src/core/numbers";
import { docxBuffer } from "../src/core/render/docx";
import { TEMPLATES, TEMPLATES_KK } from "../src/core/templates";
import type { FormData, Template } from "../src/core/types";

const NASTY = [
  "", " ", "0", "-0", "1", "-1", "-254000", "0.5", "0,5", ",5", ".5", "-0.004", "254 000", "254 000,50", "1 000 000",
  "999999999999999", "1000000000000000", "9007199254740991", "9007199254740992", "12345678901234567890", "1e21", "1e308", "1e309", "-1e309",
  "1e-7", "Infinity", "-Infinity", "NaN", "abc", "12abc", "1.2.3", "1,2,3", "++1", "--1", "0x1F", "٣", "１２", "e", "-", ".", ",",
  "<script>alert(1)</script>", "{debt:money}", "[[tk]]", "?x y?", "@trip x", "x".repeat(5000), "9".repeat(400), "2026-12-08", "99999-12-31", "0000-00-00",
];

// Детерминированный генератор: одинаковые «случайные» строки при каждом прогоне.
function rng(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}
const ALPHABET = "0123456789 ,.-+eE   абв\n";
const random = (r: () => number) => Array.from({ length: 1 + Math.floor(r() * 25) }, () => ALPHABET[Math.floor(r() * ALPHABET.length)]).join("");

const fieldsOf = (t: Template, d: FormData) => (t.groupsFor?.(d) ?? t.groups).flatMap((g) => g.fields);
const NUMERIC = new Set(["number", "date"]);

function render(t: Template, d: FormData) {
  const doc = compose(t, d);
  const text = toPlainText(doc);
  t.calc?.(d);
  t.validate(d);
  return text;
}

describe("пропись: любые числа", () => {
  const nums = [0, -0, 1, -1, 0.004, -0.5, 254000.5, 1e15, 9e15, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 2, 1e21, 1e308, Infinity, -Infinity, NaN];
  it.each(nums.map((n) => [String(n), n]))("%s не бросает исключение", (_, n) => {
    for (const lang of ["ru", "kk"] as const) {
      expect(() => moneyWords(n, lang)).not.toThrow();
      expect(() => decimalWords(n, lang)).not.toThrow();
      expect(() => countWords(n, ["день", "дня", "дней"], false, lang)).not.toThrow();
      if (canSpell(n)) expect(() => words(n, { lang })).not.toThrow();
    }
  });
  it("большие суммы пишутся прописью до 9 квадриллионов", () => {
    expect(moneyWords(1e15)).toBe("1 000 000 000 000 000 (один квадриллион) теңге 00 тиын");
    expect(moneyWords(2e15, "kk")).toContain("(екі квадриллион)");
  });
  it("ещё больше — цифрами, без ложной прописи", () => {
    expect(moneyWords("1" + "0".repeat(40))).not.toContain("(");
    expect(moneyWords(1e21)).toContain("(один секстиллион)");
  });
  it("отрицательные — со словом «минус», копейки без минуса", () => {
    expect(moneyWords(-254000.5)).toBe("-254 000 (минус двести пятьдесят четыре тысячи) теңге 50 тиын");
    expect(decimalWords(-0.5)).toBe("-0,5 (минус ноль целых пять десятых)");
  });
  it("дробь без экспоненты", () => {
    expect(decimalWords(1e-7)).toBe("0 (ноль)");
    expect(decimalWords(0.1)).toBe("0,1 (ноль целых одна десятая)");
  });
  it("даты вне 2000–2099 — год цифрами", () => {
    expect(dateWords(new Date(2150, 11, 8))).toBe("восьмого декабря 2150 года");
    expect(() => dateWordsKk(new Date(99999, 11, 31))).not.toThrow();
  });
});

describe("фазз: числовые и датовые поля всех шаблонов", () => {
  const all = [...TEMPLATES, ...TEMPLATES_KK];
  const cases = all.flatMap((t) => {
    const sel = t.groups.flatMap((g) => g.fields).find((f) => f.type === "select" && f.key === "variant");
    return (sel?.options ?? [{ value: "" }]).map((o) => [`${t.lang ?? "ru"} ${t.id}${o.value ? ` ${o.value}` : ""}`, t, o.value] as const);
  });
  it.each(cases)("%s: документ строится при любом вводе", (_, t, variant) => {
    const base: FormData = { ...defaults(t), date: "2026-12-08", ...(variant ? { variant } : {}) };
    const keys = fieldsOf(t, base).filter((f) => NUMERIC.has(f.type) || f.key === "date").map((f) => f.key);
    const r = rng(t.id.length * 7919 + variant.length);
    const inputs = [...NASTY, ...Array.from({ length: 20 }, () => random(r))];
    for (const v of inputs) {
      // Одно поле с плохим вводом, затем все поля сразу.
      for (const k of keys) expect(() => render(t, { ...base, [k]: v }), `${k} = ${JSON.stringify(v).slice(0, 40)}`).not.toThrow();
      const d = { ...base, ...Object.fromEntries(keys.map((k) => [k, v])) };
      const text = render(t, d);
      // Мусор движка: undefined, NaN, Infinity — если пользователь сам их не вводил.
      expect(text, JSON.stringify(v).slice(0, 40)).not.toMatch(/undefined/);
      if (!/NaN|Infinity/.test(v)) expect(text, JSON.stringify(v).slice(0, 40)).not.toMatch(/NaN|Infinity/);
    }
  });
  it("выгрузка .docx не падает на кривом вводе", async () => {
    for (const t of all.filter((x) => /claims-17|civil-01|claims-02|civil-04/.test(x.id))) {
      const d: FormData = { ...defaults(t), date: "2026-12-08" };
      for (const f of fieldsOf(t, d)) if (NUMERIC.has(f.type)) d[f.key] = "12345678901234567890";
      await expect(docxBuffer(compose(t, d))).resolves.toBeTruthy();
    }
  });
});

describe("выгрузка .docx: все документы и виды", () => {
  const all = [...TEMPLATES, ...TEMPLATES_KK].flatMap((t) => {
    const sel = t.groups.flatMap((g) => g.fields).find((f) => f.type === "select" && f.key === "variant");
    return (sel?.options ?? [{ value: "" }]).map((o) => [`${t.lang ?? "ru"} ${t.id}${o.value ? ` ${o.value}` : ""}`, t, o.value] as const);
  });
  it.each(all)("%s: файл собирается", async (_, t, variant) => {
    const buf = await docxBuffer(compose(t, { ...defaults(t), date: "2026-12-09", ...(variant ? { variant } : {}) }));
    expect(buf.subarray(0, 2).toString()).toBe("PK");
  });
});
