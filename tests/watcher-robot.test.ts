import { describe, expect, it } from "vitest";
// @ts-expect-error — модуль робота на чистом JS
import { classifyChange, trimToQuote } from "../scripts/adilet-watcher/lib.mjs";

describe("Adilet Watcher: правка по сути или редакционная", () => {
  it("запятые, точка, ё и кавычки — редакционная правка", () => {
    expect(classifyChange("кредитор имеет право в случае неисполнения", "кредитор имеет право, в случае неисполнения,").kind).toBe("editorial");
    expect(classifyChange("«ещё» срок", "\"еще\" срок").kind).toBe("same");
    expect(classifyChange("«ещё» срок", "\"еще\" срок.").kind).toBe("editorial");
  });
  it("написание слова в одну-две буквы — редакционная", () => {
    const c = classifyChange("одна сторона (заимодатель) передает", "одна сторона (займодатель) передает");
    expect(c.kind).toBe("editorial");
    expect(c.notes).toContain("написание: «заимодатель» → «займодатель»");
  });
  it("другие слова, цифры, новый текст — по сути, нужна проверка", () => {
    expect(classifyChange("в течение трех месяцев", "в течение шести месяцев").kind).toBe("substantive");
    expect(classifyChange("не более 3 лет", "не более 5 лет").kind).toBe("substantive");
    expect(classifyChange("1) участвовать; 2) получать дивиденды", "1) участвовать; 1-1) предлагать вопросы; 2) получать дивиденды").kind).toBe("substantive");
    expect(classifyChange("суд вправе уменьшить", "суд обязан уменьшить").kind).toBe("substantive");
  });
  it("лишнее предложение в конце пункта в цитату не попадает", () => {
    const t = trimToQuote("Обязательство прекращается зачетом встречного требования, срок которого наступил. Для зачета достаточно заявления одной стороны.", "Обязательство прекращается зачетом встречного требования, срок которого наступил");
    expect(t).toBe("Обязательство прекращается зачетом встречного требования, срок которого наступил.");
  });
});
