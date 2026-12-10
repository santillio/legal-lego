import { describe, expect, test } from "vitest";
import { SPECS } from "../src/core/specs";
import { KK_SPECS } from "../src/core/specs/kk";

// Падеж ФИО ({toName:gen}) есть только в русском тексте: в казахском склонение пишется в самом тексте.
// Падеж ФИО (:gen) и числа (:days.gen) — только в русском тексте; формы по полу {g:…} в казахском не нужны.
const tokens = (l: string) => [...l.matchAll(/\{\w+(?::\w+(?:\.gen)?)?\}|\[\[[^\]]+\]\]/g)].map((m) => m[0].replace(/\.gen\}$/, "}").replace(/:(gen|dat|ins|acc)\}$/, "}")).sort();
const prefix = (l: string) => l.match(/^(@[\w|]+ )?([?!]\w+ )*(# )?/)![0];

describe("казахские тексты документов", () => {
  test.each(SPECS.filter((s) => KK_SPECS[s.doc]).map((s) => [s.doc, s] as const))("%s: строки и поля совпадают с русским текстом", (id, s) => {
    const k = KK_SPECS[id];
    expect(k.body.length).toBe(s.body.length);
    s.body.forEach((l, i) => {
      expect(prefix(k.body[i]), `${id}[${i}]`).toBe(prefix(l));
      expect(tokens(k.body[i]), `${id}[${i}]`).toEqual(tokens(l));
    });
    expect(!!k.ask).toBe(!!s.ask);
    if (s.ask) {
      expect(k.ask!.items.length).toBe(s.ask.items.length);
      s.ask.items.forEach((l, i) => {
        expect(prefix(k.ask!.items[i])).toBe(prefix(l));
        expect(tokens(k.ask!.items[i]), `${id} ask[${i}]`).toEqual(tokens(l));
      });
    }
    expect((k.after ?? []).length).toBe((s.after ?? []).length);
    (s.after ?? []).forEach((l, i) => {
      expect(prefix(k.after![i])).toBe(prefix(l));
      expect(tokens(k.after![i])).toEqual(tokens(l));
    });
    if (s.variant) {
      for (const o of s.variant.options) {
        expect(k.variant?.options[o.value]?.label, `${id} ${o.value}`).toBeTruthy();
        expect(!!k.variant?.options[o.value]?.heading, `${id} ${o.value} heading`).toBe(!!o.heading);
      }
    }
    if (s.attachments) expect(k.attachments?.split("\n").length, id).toBe(s.attachments.split("\n").length);
  });
});

test("у каждой спецификации есть казахский текст", () => {
  expect(SPECS.filter((s) => !KK_SPECS[s.doc]).map((s) => s.doc)).toEqual([]);
});

import { NORMS as ALL_NORMS, normKk as nk, type NormId as NId } from "../src/core/norms";
describe("нормы на казахском", () => {
  test("у каждой нормы есть акт и суть, у каждой цитаты — перевод и ссылка", () => {
    for (const id of Object.keys(ALL_NORMS) as NId[]) {
      const n = ALL_NORMS[id] as { quote?: string; article?: string; cite?: string };
      const k = nk(id);
      expect(k.act, id).toBeTruthy();
      expect(k.summary, id).toBeTruthy();
      if (n.article) expect(k.article, id).not.toMatch(/ст\.|п\.|ч\./);
      if (n.quote) { expect(k.quote, id).toBeTruthy(); expect(k.cite, id).toBeTruthy(); }
    }
  });
});

import { readFileSync, readdirSync } from "fs";
import { UI_KK } from "../src/core/kk/ui";
import { catalogFor } from "../src/core/catalog";
import { guidesFor } from "../src/core/guides";
import { LEGAL_PAGES, legalDoc } from "../src/core/legal";
import catJson from "../src/core/kk/catalog.json";
import guidesJson from "../src/core/kk/guides.json";
describe("интерфейс и справочники на казахском", () => {
  test("каждая строка t(\"…\") в компонентах переведена", () => {
    const miss: string[] = [];
    for (const f of readdirSync("src/components")) {
      const src = readFileSync(`src/components/${f}`, "utf8");
      for (const m of src.matchAll(/\b(?:t|ui)\("((?:[^"\\]|\\.)*)"/g)) if (!(m[1] in UI_KK)) miss.push(m[1]);
    }
    expect(miss).toEqual([]);
  });
  test("у каждой строки каталога и гайдов есть перевод", () => {
    const cat = catJson as Record<string, string>;
    const gd = guidesJson as Record<string, string>;
    const C = catalogFor("ru");
    const catStrings = [
      ...C.DOCS.flatMap((d) => [d.title, d.to, d.acts, d.req, d.term, d.sub]),
      ...C.CATEGORIES.flatMap((c) => [c.title, c.intro, ...c.subs]),
      ...C.BRANCHES.map((b) => b.title),
      ...C.ACTS.flatMap((a) => [a.title, a.kind, a.group, a.req, a.status, a.use]),
    ].filter(Boolean);
    const gStrings = guidesFor("ru").flatMap((g) => [g.title, g.who, g.summary, g.time, ...(g.pitfalls ?? []), ...(g.sources ?? []), ...g.steps.flatMap((s) => [s.title, s.text, s.where ?? "", s.term ?? "", s.fee ?? "", ...(s.fill ?? []), ...(s.attach ?? [])])]).filter(Boolean);
    expect(catStrings.filter((s) => !(s in cat))).toEqual([]);
    expect(gStrings.filter((s) => !(s in gd))).toEqual([]);
  });
  test("правовые страницы: казахская версия той же структуры", () => {
    for (const p of LEGAL_PAGES) {
      const a = legalDoc(p.id, "ru").blocks.map((b) => b.kind + ("items" in b ? b.items.length : "rows" in b ? b.rows.length : ""));
      const b = legalDoc(p.id, "kk").blocks.map((b) => b.kind + ("items" in b ? b.items.length : "rows" in b ? b.rows.length : ""));
      expect(b).toEqual(a);
    }
  });
});

import { DICT } from "../src/core/kk/dict";
import { ACTS_KK, TEXT_KK } from "../src/core/kk/norms";
describe("в казахских текстах нет русских остатков", () => {
  // Пометка по-казахски «тексеру»; «гайд» и «лента» — русские слова, по-казахски «нұсқаулық» и «таспа».
  const bad = /проверить|уточнить|[Гг]айд|(^|[^а-яё])[Лл]ент[аеуы]/;
  test("интерфейс, анкеты, каталог, гайды и правовые страницы", () => {
    const vals = [
      ...Object.values(UI_KK), ...Object.values(DICT),
      ...Object.values(catJson as Record<string, string>), ...Object.values(guidesJson as Record<string, string>),
      ...LEGAL_PAGES.map((p) => JSON.stringify(legalDoc(p.id, "kk").blocks)),
      JSON.stringify(Object.values(ACTS_KK)), JSON.stringify(Object.values(TEXT_KK)), JSON.stringify(KK_SPECS),
    ];
    expect(vals.filter((v) => bad.test(v))).toEqual([]);
  });
  test("казахский README без русской пометки и внутреннего списка задач", () => {
    const md = readFileSync("README.md", "utf8");
    expect(md).not.toMatch(/проверить|- \[ \]/);
    expect(readFileSync("README.ru.md", "utf8")).not.toMatch(/- \[ \]/);
  });
});
