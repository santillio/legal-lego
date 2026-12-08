import { describe, expect, it } from "vitest";
import { countWords, dateWords, decimalWords, moneyWords, ordinalGenitive, plural, words } from "../src/core/numbers";

describe("words (ru)", () => {
  it.each([
    [0, "ноль"],
    [1, "один"],
    [11, "одиннадцать"],
    [21, "двадцать один"],
    [167, "сто шестьдесят семь"],
    [1001, "одна тысяча один"],
    [2_021_000, "два миллиона двадцать одна тысяча"],
    [4_850_000, "четыре миллиона восемьсот пятьдесят тысяч"],
    [1_000_000_000, "один миллиард"],
  ])("%i → %s", (n, s) => expect(words(n)).toBe(s));

  it("женский род для единиц", () => expect(words(2, { fem: true })).toBe("две"));
});

describe("words (kk)", () => {
  it.each([
    [167, "жүз алпыс жеті"],
    [2026, "екі мың жиырма алты"],
    [300, "үш жүз"],
  ])("%i → %s", (n, s) => expect(words(n, { lang: "kk" })).toBe(s));
});

describe("форматы", () => {
  it("plural", () => {
    expect(plural(1, ["день", "дня", "дней"])).toBe("день");
    expect(plural(3, ["день", "дня", "дней"])).toBe("дня");
    expect(plural(11, ["день", "дня", "дней"])).toBe("дней");
    expect(plural(112, ["день", "дня", "дней"])).toBe("дней");
  });
  it("сумма", () => expect(moneyWords(5_095_500.5)).toBe("5 095 500 (пять миллионов девяносто пять тысяч пятьсот) теңге 50 тиын"));
  it("количество", () => expect(countWords(15, ["рабочий день", "рабочих дня", "рабочих дней"])).toBe("15 (пятнадцать) рабочих дней"));
  it("дробь", () => {
    expect(decimalWords(0.1)).toBe("0,1 (ноль целых одна десятая)");
    expect(decimalWords(2.25)).toBe("2,25 (две целых двадцать пять сотых)");
    expect(decimalWords(3)).toBe("3 (три)");
  });
  it("порядковые", () => {
    expect(ordinalGenitive(3)).toBe("третьего");
    expect(ordinalGenitive(26)).toBe("двадцать шестого");
    expect(ordinalGenitive(40)).toBe("сорокового");
  });
  it("дата", () => {
    expect(dateWords(new Date(2026, 11, 8))).toBe("восьмого декабря две тысячи двадцать шестого года");
    expect(dateWords(new Date(2030, 0, 31))).toBe("тридцать первого января две тысячи тридцатого года");
  });
});
