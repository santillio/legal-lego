import { describe, expect, it } from "vitest";
import { isLegalDraft, LEGAL_PAGES } from "../src/core/legal";
import { LEGAL_TEXTS } from "../src/core/legal/texts";

// PRIV-1: пока в тексте реквизиты владельца в скобках, страница помечается «Проект» и соглашение не «принимается».
describe("правовые страницы: пометка «проект»", () => {
  it("страница с незаполненными реквизитами — проект", () => {
    for (const p of LEGAL_PAGES) {
      const gaps = /\[(Наименование\/ФИО владельца|БИН\/ИИН|e-mail для обращений|Дата редакции)\]/.test(LEGAL_TEXTS[p.id].ru);
      if (gaps) expect(isLegalDraft(p.id), p.id).toBe(true);
    }
  });
  it("в казахской версии те же реквизиты тоже ловятся", () => {
    for (const p of LEGAL_PAGES) {
      if (/\[(Иесінің атауы\/ТАӘ|БСН\/ЖСН|Редакция күні)\]/.test(LEGAL_TEXTS[p.id].kk)) expect(isLegalDraft(p.id), p.id).toBe(true);
    }
  });
});
