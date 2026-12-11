import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { describe, expect, it } from "vitest";
// @ts-expect-error — модуль на чистом JS (его запускает workflow norm-review.yml)
import { applyDecisions, parseIssue as parseIssueJs, prBody } from "../scripts/norm-review/lib.mjs";
import { NORMS, needsCheck, normKk, type Norm, type NormId } from "../src/core/norms";
import { issueBody, issueTitle, issueUrl, parseIssue, reviewItems, type Decision } from "../src/core/review";

const root = path.resolve(__dirname, "..");
const read = (f: string) => fs.readFileSync(path.join(root, f), "utf8");
const CURRENT = { norms: read("src/core/norms.ts"), kk: read("src/core/kk/norms.ts") };

/** Собирает исправленные тексты norms.ts и kk/norms.ts и возвращает их NORMS — как увидит сайт после Merge. */
async function load(files: { norms: string; kk: string }): Promise<{ NORMS: Record<string, Norm>; normKk: typeof normKk; needsCheck: typeof needsCheck }> {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "review-"));
  const kkFile = path.join(tmp, "kk-norms.ts");
  fs.writeFileSync(kkFile, files.kk);
  const out = path.join(tmp, "b.cjs");
  await build({
    stdin: { contents: files.norms, resolveDir: path.join(root, "src/core"), loader: "ts" },
    bundle: true, platform: "node", format: "cjs", outfile: out, logLevel: "error",
    plugins: [{ name: "kk", setup: (b) => b.onResolve({ filter: /^\.\/kk\/norms$/ }, () => ({ path: kkFile })) }],
  });
  const m = createRequire(import.meta.url)(out);
  return { NORMS: m.NORMS, normKk: m.normKk, needsCheck: m.needsCheck };
}

/**
 * Реестр «до приёмки»: юрист принял все нормы 11.12.2026, поэтому сверку гоняем на копии norms.ts,
 * где часть норм снова ждёт юриста: правки робота, несверенная цитата, акт целиком и казахские цитаты.
 */
function pending(files: { norms: string; kk: string }) {
  const lines = files.norms.split("\n");
  const edit = (id: string, fn: (l: string) => string) => {
    const i = lines.findIndex((l) => l.startsWith(`  ${id}: `));
    const before = lines[i];
    lines[i] = fn(before ?? "");
    if (!before || lines[i] === before) throw new Error(`фикстура: строка ${id} не поменялась`);
  };
  const byRobot = (art: string) => (l: string) =>
    l.replace(/verifiedAt: "[^"]*", source: "[^"]*"/, () => `quoteChecked: false, was: "Прежняя редакция ст. ${art}", source: "Adilet Watcher: текст ст. ${art} изменился, цитата заменена — сверьте"`);
  edit("gk299", byRobot("299"));
  edit("ao14", byRobot("14"));
  edit("gk380", (l) => l.replace("{ quoteCheckedKk: true }", "{ quoteChecked: false, quoteCheckedKk: true }"));
  edit("ksLaw", (l) => l.replace(/status: "verified", verifiedAt: "[^"]*", source: "[^"]*"/, 'status: "unverified"'));
  edit("gk406", (l) => l.replace(", { quoteCheckedKk: true }),", "),"));
  edit("gk49", (l) => l.replace(", { quoteCheckedKk: true }),", "),"));
  return { ...files, norms: lines.join("\n") };
}

const FILES = pending(CURRENT);
const FIX = await load(FILES);
const fresh = () => structuredClone(FIX.NORMS) as Record<string, Norm>;
const ITEMS = reviewItems(FIX.NORMS);
const OPT = { today: "2026-12-10", ref: "issue #99" };

describe("Сверка норм юристом: список", () => {
  it("в списке всё, что в документах стоит с пометкой «проверить»", () => {
    const ru = (Object.values(NORMS) as Norm[]).filter((n) => needsCheck(n, "ru")).map((n) => `${n.id}:ru`);
    expect(reviewItems().filter((i) => i.lang === "ru").map((i) => i.key).sort()).toEqual(ru.sort());
    // На копии «до приёмки»: все виды пунктов, правки робота первыми.
    expect(ITEMS.map((i) => i.key)).toEqual(["gk299:ru", "ao14:ru", "gk380:ru", "ksLaw:ru", "gk49:kk", "gk406:kk"]);
    expect(ITEMS.map((i) => i.kind)).toEqual(["watcher", "watcher", "quote", "act", "kk", "kk"]);
    for (const i of ITEMS) expect(i.text, i.key).toBeTruthy();
  });
  it("ҚАЗ-цитата в списке только при сверенной русской", () => {
    for (const i of ITEMS.filter((x) => x.lang === "kk")) {
      expect(needsCheck(FIX.NORMS[i.id], "ru")).toBe(false);
      expect(i.ru).toBe(FIX.NORMS[i.id].quote);
    }
  });
});

describe("Сверка норм юристом: issue", () => {
  const ds: Decision[] = [
    { id: "gk299", lang: "ru", action: "ok" },
    { id: "ao14", lang: "ru", action: "fix", text: "Новый «текст» \"с кавычками\"\nи переносом", note: "по ред. 20.08.2026" },
  ];
  it("страница и робот читают один формат", () => {
    const body = issueBody(ds, ITEMS);
    expect(parseIssue(body)).toEqual(ds);
    expect(parseIssueJs(body)).toEqual(ds);
    expect(parseIssueJs("просто issue")).toEqual([]);
    expect(issueTitle(ds, new Date("2026-12-10T05:00:00Z"))).toBe("Сверка норм юристом: 2 решения (10.12.2026)");
    expect(issueUrl("a", body)).toMatch(/^https:\/\/github\.com\/santillio\/legal-lego\/issues\/new\?title=a&body=/);
  });
});

describe("Сверка норм юристом: правка файлов", () => {
  it("«Сверено» по всему списку снимает все пометки, файлы собираются", async () => {
    const ds = ITEMS.map((i) => ({ id: i.id, lang: i.lang, action: "ok" as const }));
    const r = applyDecisions(FILES, ds, fresh(), OPT);
    expect(r.skipped).toEqual([]);
    expect(r.applied).toHaveLength(ITEMS.length);
    const m = await load(r);
    for (const i of ITEMS) {
      const n = m.NORMS[i.id];
      expect(m.needsCheck(n, i.lang), i.key).toBe(false);
      expect(n.quote).toBe(FIX.NORMS[i.id].quote);
      if (i.lang === "ru") {
        expect(n.was).toBeUndefined();
        expect(n.verifiedAt).toBe("2026-12-10");
        expect(n.source).toBe("Сверено юристом с adilet.zan.kz 10.12.2026 (issue #99)");
      }
    }
    // Чужие нормы не тронуты.
    for (const [id, n] of Object.entries(FIX.NORMS) as [string, Norm][]) {
      if (ITEMS.some((i) => i.id === id)) continue;
      expect(m.NORMS[id], id).toEqual(n);
    }
    // В файле не осталось пометок «проверить».
    expect(r.norms).not.toMatch(/[{,] quoteChecked: false/);
  });

  it("«Исправить» меняет цитату и снимает пометку; казахский — в kk/norms.ts", async () => {
    const watcher = ITEMS.find((i) => i.kind === "watcher")!;
    const kk = ITEMS.find((i) => i.lang === "kk")!;
    const r = applyDecisions(FILES, [
      { id: watcher.id, lang: "ru", action: "fix", text: "«Исправленный текст нормы, ст. 1»", note: "сверил" },
      { id: kk.id, lang: "kk", action: "fix", text: "Түзетілген  мәтін\n«дәйексөз»" },
    ], fresh(), OPT);
    expect(r.skipped).toEqual([]);
    const m = await load(r);
    expect(m.NORMS[watcher.id].quote).toBe("Исправленный текст нормы, ст. 1");
    expect(m.needsCheck(m.NORMS[watcher.id], "ru")).toBe(false);
    expect(m.normKk(kk.id as NormId).quote).toBe("Түзетілген мәтін «дәйексөз»");
    expect(m.needsCheck(m.NORMS[kk.id], "kk")).toBe(false);
    const body = prBody(r, { issue: 99, tests: true });
    expect(body).toContain("Closes #99");
    expect(body).toContain("Исправленный текст нормы");
  });

  it("акт целиком: «Сверено» и новое название", async () => {
    const acts = ITEMS.filter((i) => i.kind === "act");
    if (!acts.length) return;
    const r = applyDecisions(FILES, [{ id: acts[0].id, lang: "ru", action: "fix", text: "Закон РК «О проверочном акте»" }], fresh(), OPT);
    const m = await load(r);
    expect(m.NORMS[acts[0].id].act).toBe("Закон РК «О проверочном акте»");
    expect(m.NORMS[acts[0].id].status).toBe("verified");
    expect(r.notes.length).toBe(1);
  });

  it("мусор и повторы не применяются", () => {
    const first = ITEMS[0];
    const r = applyDecisions(FILES, [
      { id: "nope", lang: "ru", action: "ok" },
      { id: first.id, lang: first.lang, action: "delete" },
      { id: first.id, lang: first.lang, action: "fix", text: "   " },
      { id: "gk9", lang: "ru", action: "ok" }, // gk9 сверена и в копии
      { id: first.id, lang: first.lang, action: "ok" },
      { id: first.id, lang: first.lang, action: "ok" },
    ], fresh(), OPT);
    expect(r.applied).toHaveLength(1);
    expect(r.skipped.map((s: { why: string }) => s.why)).toEqual(["нет такой нормы", "непонятное решение", "пустой исправленный текст", "уже сверено", "повтор"]);
  });
});
