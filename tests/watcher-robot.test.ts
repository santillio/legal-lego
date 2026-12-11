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

// @ts-expect-error — модуль робота на чистом JS
import { cyr, quoteFound, splitArticlesKk, htmlToLinesKk } from "../scripts/adilet-watcher/lib.mjs";
import fs from "node:fs";
import { NORMS, type Norm } from "../src/core/norms";
import { TEXT_KK, QUOTE_KK_ADILET } from "../src/core/kk/norms";

describe("Adilet Watcher: казахский текст", () => {
  it("латинские двойники в казахских словах → кириллица, латиница вне слов не трогается", () => {
    expect(cyr("Қоғам акционерi: бap iс-әрекет; LLP «Internet»")).toBe("Қоғам акционері: бар іс-әрекет; LLP «Internet»");
  });
  it("статьи казахского текста: «N-бап», без «Ескерту», пометок о будущей редакции и заголовков глав", () => {
    const html = "<p>12-бап. Атауы</p><p>1. Мәтін;</p><p>Ескерту. 12-бапқа өзгеріс енгізілді</p><p>3) тармақшаға өзгеріс енгізу көзделген – ҚР 12.06.2026 № 311-VIII</p><p>3) мәтін.</p><p>2-тарау. ТАРАУ</p><p>Тарау мәтіні</p><p>12-1-бап. Келесі</p><p>Мәтін</p>";
    const a = splitArticlesKk(htmlToLinesKk(html));
    expect(a["12"].lines).toEqual(["1. Мәтін;", "3) мәтін."]);
    expect(a["12-1"].lines).toEqual(["Мәтін"]);
  });
});

describe("Казахские цитаты — официальный текст adilet", () => {
  const base = JSON.parse(fs.readFileSync("watcher/baseline.json", "utf8"));
  const withKk = (Object.values(NORMS) as Norm[]).filter((n) => n.article && TEXT_KK[n.id]?.[1]);
  it("каждая казахская цитата дословно стоит в казахском тексте статьи на adilet (память робота)", () => {
    expect(withKk.length).toBeGreaterThan(100);
    for (const n of withKk) {
      const kk = base.normsKk?.[n.id];
      expect(kk, n.id).toBeTruthy();
      expect(quoteFound(TEXT_KK[n.id]![1], kk.lines.join("\n")), n.id).toBe(true);
      expect(QUOTE_KK_ADILET[n.id], n.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it("в казахских цитатах нет латинских букв внутри слов и прямых кавычек", () => {
    for (const n of withKk) {
      const q = TEXT_KK[n.id]![1]!;
      expect(cyr(q), n.id).toBe(q);
      expect(q, n.id).not.toMatch(/"/);
    }
  });
});
