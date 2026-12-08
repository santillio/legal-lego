import { describe, expect, it } from "vitest";
import { addWorkingDays, isWorkingDay, parseISO, toISO } from "../src/core/dates";
import { compose, defaults, emptyData, hasBlanks, toPlainText } from "../src/core/doc";
import { NORMS } from "../src/core/norms";
import { docxBuffer } from "../src/core/render/docx";
import { TEMPLATES } from "../src/core/templates";
import { isValidIinBin } from "../src/core/validators";

describe("даты", () => {
  it("праздники и выходные", () => {
    expect(isWorkingDay(parseISO("2026-12-16")!)).toBe(false);
    expect(isWorkingDay(parseISO("2026-12-15")!)).toBe(true);
    expect(isWorkingDay(parseISO("2026-12-19")!)).toBe(false);
  });
  it("15 рабочих дней с 08.12.2026 с учётом 16 декабря", () => {
    expect(toISO(addWorkingDays(parseISO("2026-12-08")!, 15))).toBe("2026-12-30");
  });
  it("некорректная дата", () => expect(parseISO("2026-02-30")).toBeNull());
});

describe("ИИН/БИН", () => {
  it.each(["210440012348", "190340098761", "880214400120", "910506300457"])("%s корректен", (v) => expect(isValidIinBin(v)).toBe(true));
  it("ошибка в цифре", () => expect(isValidIinBin("210440012349")).toBe(false));
  it("не 12 цифр", () => expect(isValidIinBin("12345")).toBe(false));
});

describe.each(TEMPLATES.map((t) => [t.id, t] as const))("шаблон %s", (_id, t) => {
  const data = { ...defaults(t), date: "2026-12-08" };
  const doc = compose(t, data);

  it("пример собирается без пустых полей и ошибок", () => {
    expect(hasBlanks(doc)).toBe(false);
    expect(t.validate(data).filter((w) => w.level === "error")).toEqual([]);
  });
  it("все сноски ведут на нормы из реестра", () => {
    for (const id of doc.norms) expect(NORMS[id]).toBeDefined();
    expect(doc.norms.length).toBeGreaterThan(0);
  });
  it("пустая анкета даёт пометки и ошибки, но не падает", () => {
    const empty = compose(t, emptyData(t));
    expect(hasBlanks(empty)).toBe(true);
    expect(t.validate(emptyData(t)).length).toBeGreaterThan(0);
  });
  it("выгрузка в .docx", async () => {
    const buf = await docxBuffer(doc);
    expect(buf.subarray(0, 2).toString()).toBe("PK");
    expect(buf.length).toBeGreaterThan(3000);
  });
});

describe("тексты", () => {
  it("претензия: суммы прописью и расчёт неустойки", () => {
    const t = TEMPLATES[0];
    const text = toPlainText(compose(t, { ...defaults(t), date: "2026-12-08" }));
    expect(text).toContain("4 850 000 (четыре миллиона восемьсот пятьдесят тысяч) теңге 00 тиын");
    expect(text).toContain("54 (пятьдесят четыре) дня");
    expect(text).toContain("261 900 (двести шестьдесят одна тысяча девятьсот) теңге 00 тиын");
  });
  it("доверенность: дата прописью", () => {
    const t = TEMPLATES[2];
    const text = toPlainText(compose(t, { ...defaults(t), date: "2026-12-08" }));
    expect(text).toContain("восьмого декабря две тысячи двадцать шестого года");
  });
});

import { canAsk, contactUrl, hasContacts, CONTACTS } from "../src/core/contacts";
describe("контакты юриста", () => {
  const empty = { whatsapp: "", telegram: "", instagram: "", email: "" };
  const full = { whatsapp: "+7 (700) 000-00-00", telegram: "@lawyer_test", instagram: "https://instagram.com/lawyer_test", email: "test@example.kz" };
  it("без контактов ничего не показывается", () => {
    expect(hasContacts(empty)).toBe(false);
    expect(canAsk(empty)).toBe(false);
    expect(contactUrl(empty, "whatsapp", "x")).toBeNull();
  });
  it("ссылки собираются из любого написания", () => {
    expect(contactUrl(full, "whatsapp", "Вопрос «Иск»")).toBe(`https://wa.me/77000000000?text=${encodeURIComponent("Вопрос «Иск»")}`);
    expect(contactUrl(full, "telegram")).toBe("https://t.me/lawyer_test");
    expect(contactUrl(full, "instagram")).toBe("https://instagram.com/lawyer_test");
    expect(contactUrl(full, "email", "Тема")).toBe(`mailto:test@example.kz?subject=${encodeURIComponent("Тема")}`);
    expect(canAsk({ ...empty, instagram: "x" })).toBe(false);
  });
  it("в конфиге нет выдуманных контактов: только пусто или похоже на настоящие", () => {
    expect(CONTACTS.email === "" || /@/.test(CONTACTS.email)).toBe(true);
    expect(CONTACTS.whatsapp === "" || /^\+?\d[\d\s()-]{9,}$/.test(CONTACTS.whatsapp)).toBe(true);
  });
});
