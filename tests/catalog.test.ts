import { describe, expect, it } from "vitest";
import { ACTS, BRANCHES, CATEGORIES, DOCS, docVerified, searchDocs, searchActs, splitChecks } from "../src/core/catalog";
import { TEMPLATES, templateFor } from "../src/core/templates";

describe("каталог", () => {
  it("содержит все 158 документов из реестра в 10 разделах", () => {
    expect(DOCS).toHaveLength(158);
    expect(CATEGORIES).toHaveLength(10);
    expect(new Set(DOCS.map((d) => d.id)).size).toBe(158);
  });
  it("у каждого документа есть раздел и подраздел из списка", () => {
    for (const d of DOCS) {
      const c = CATEGORIES.find((x) => x.id === d.cat);
      expect(c, d.id).toBeTruthy();
      expect(c!.subs, d.id).toContain(d.sub);
    }
  });
  it("каждый документ отнесён к отрасли права", () => {
    const ids = BRANCHES.map((b) => b.id);
    for (const d of DOCS) {
      expect(d.branches.length, d.id).toBeGreaterThan(0);
      for (const b of d.branches) expect(ids, d.id).toContain(b);
    }
  });
  it("у каждого документа каталога есть конструктор", () => {
    expect(DOCS.filter((d) => !templateFor(d)).map((d) => d.id)).toEqual([]);
  });
  it("каждый шаблон привязан к документу каталога", () => {
    for (const t of TEMPLATES) expect(DOCS.some((d) => templateFor(d) === t.id), t.id).toBe(true);
  });
  it("поиск учитывает формы слов", () => {
    expect(searchDocs("алименты").map((d) => d.id)).toEqual(expect.arrayContaining(["civil-06", "corporate-11"]));
    expect(searchDocs("судебный исполнитель").length).toBeGreaterThan(0);
    expect(searchActs("банкротство").length).toBeGreaterThan(0);
  });
  it("пометки [проверить] отделяются от текста", () => {
    expect(splitChecks("ГК ст. 353 [проверить]")).toEqual([{ text: "ГК ст. 353 " }, { text: "проверить", check: true }]);
    expect(docVerified(DOCS.find((d) => d.id === "civil-05")!)).toBe(true);
  });
  it("утратившие силу акты помечены", () => {
    expect(ACTS.filter((a) => a.lost).map((a) => a.title)).toHaveLength(2);
  });
});

describe("отрасли права", () => {
  it("у документа нет повторов отраслей, каждая отрасль не пустая", () => {
    for (const d of DOCS) expect(new Set(d.branches).size, d.id).toBe(d.branches.length);
    for (const b of BRANCHES) expect(DOCS.some((d) => d.branches.includes(b.id)), b.id).toBe(true);
  });
  it("поиск находит по названию отрасли", () => {
    expect(searchDocs("наследственное право").length).toBeGreaterThan(0);
  });
});
