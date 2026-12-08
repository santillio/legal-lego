import { describe, expect, test } from "vitest";
import { getDoc } from "../src/core/catalog";
import { GUIDES, guidesForDoc } from "../src/core/guides";
import { NORMS } from "../src/core/norms";

describe("гайды", () => {
  test("уникальные id и непустые шаги", () => {
    expect(new Set(GUIDES.map((g) => g.id)).size).toBe(GUIDES.length);
    for (const g of GUIDES) {
      expect(g.steps.length, g.id).toBeGreaterThanOrEqual(3);
      for (const s of g.steps) expect(s.text.length, `${g.id}: ${s.title}`).toBeGreaterThan(30);
    }
  });

  test.each(GUIDES.map((g) => [g.id, g] as const))("%s: ссылки на документы и нормы существуют", (_, g) => {
    for (const s of g.steps) {
      for (const d of s.docs ?? []) expect(getDoc(d), `${g.id}/${s.title}: ${d}`).toBeTruthy();
      for (const n of s.norms ?? []) expect(NORMS[n], `${g.id}/${s.title}: ${n}`).toBeTruthy();
    }
  });

  test("у каждого гайда есть нормы и хотя бы один документ (кроме общего)", () => {
    for (const g of GUIDES) {
      expect(g.steps.some((s) => s.norms?.length), g.id).toBe(true);
      if (g.id !== "filing-basics") expect(g.steps.some((s) => s.docs?.length), g.id).toBe(true);
    }
  });

  test("пометки [проверить] закрыты скобкой", () => {
    for (const g of GUIDES) {
      const all = JSON.stringify(g);
      expect((all.match(/\[проверить/g) ?? []).length, g.id).toBe((all.match(/\[проверить[^\]]*\]/g) ?? []).length);
    }
  });

  test("гайды находятся по документу", () => {
    expect(guidesForDoc("claims-02").map((g) => g.id)).toContain("debt");
    expect(guidesForDoc("applications-07").map((g) => g.id)).toContain("inheritance");
  });
});
