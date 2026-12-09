import { describe, expect, it } from "vitest";
import { compose, defaults, overrideKey, toPlainText } from "../src/core/doc";
import { declineName, guessGender, looksLikePerson } from "../src/core/decline";
import { getTemplate } from "../src/core/templates";

describe("склонение ФИО", () => {
  it.each([
    ["Тұраров Санжар Аңсарұлы", "gen", "Тұрарова Санжара Аңсарұлы"],
    ["Тұраров Санжар Аңсарұлы", "ins", "Тұраровым Санжаром Аңсарұлы"],
    ["Тұраров Санжар Аңсарұлы", "dat", "Тұрарову Санжару Аңсарұлы"],
    ["Иванов Иван Иванович", "gen", "Иванова Ивана Ивановича"],
    ["Иванов Иван Иванович", "ins", "Ивановым Иваном Ивановичем"],
    ["Сейтказина Динара Маратовна", "gen", "Сейтказиной Динары Маратовны"],
    ["Сейтказина Динара Маратовна", "dat", "Сейтказиной Динаре Маратовне"],
    ["Сейтказина Динара Маратовна", "ins", "Сейтказиной Динарой Маратовной"],
    ["Нұрланова Айгерим Болатқызы", "gen", "Нұрлановой Айгерим Болатқызы"],
    ["Ким Сергей Петрович", "gen", "Кима Сергея Петровича"],
    ["Шевченко Мария Ивановна", "gen", "Шевченко Марии Ивановны"],
    ["Ким Ольга Викторовна", "ins", "Ким Ольгой Викторовной"],
    ["Абдрахманов Али", "gen", "Абдрахманова Али"],
    ["Иванов И.И.", "gen", "Иванова И.И."],
    ["Жуковский Илья Сергеевич", "dat", "Жуковскому Илье Сергеевичу"],
  ] as const)("%s → %s", (name, c, want) => expect(declineName(name, c)).toBe(want));

  it("организации и ИП не склоняются", () => {
    for (const n of ["ТОО «Алтын Сауда»", "АО «Банк»", "ИП Иванов Иван", "Согласительная комиссия ТОО «Х»"]) expect(declineName(n, "gen")).toBe(n);
  });
  it("пол по ИИН, если нет отчества", () => {
    expect(guessGender("Ахметова Сая", "880214400120")).toBe("f");
    expect(guessGender("Бекет Ержан", "990608300822")).toBe("m");
    expect(declineName("Бекет Ержан", "gen", "990608300822")).toBe("Бекета Ержана");
  });
  it("непонятное не трогаем", () => {
    expect(looksLikePerson("123")).toBe(false);
    expect(declineName("Бекет Ержан", "gen")).toBe("Бекет Ержан");
  });
});

describe("правка «только здесь»", () => {
  const t = getTemplate("claim-debt")!;
  const d = { ...defaults(t), fromName: "Тұраров Санжар Аңсарұлы", fromId: "990608300822", date: "2026-12-09" };
  it("шапка и текст склоняются, анкета не меняется", () => {
    const text = toPlainText(compose(t, d));
    expect(text).toContain("от Тұрарова Санжара Аңсарұлы");
    expect(text).toContain("Между Тұраровым Санжаром Аңсарұлы");
    expect(d.fromName).toBe("Тұраров Санжар Аңсарұлы");
  });
  it("ручная правка одного места не трогает другие", () => {
    const doc = compose(t, d);
    const occs = doc.blocks.flatMap((b) => (b.kind === "p" ? b.runs : b.kind === "address" ? b.lines.flat() : b.kind === "sign" ? b.left : [])).filter((r) => typeof r === "object" && "occ" in r && r.field === "fromName").map((r) => (r as { occ: string }).occ);
    expect(occs.length).toBeGreaterThan(1);
    const text = toPlainText(compose(t, { ...d, [overrideKey(occs[1])]: "ТЕСТ Тұраровым" }));
    expect(text).toContain("ТЕСТ Тұраровым");
    expect(text).toContain("от Тұрарова Санжара Аңсарұлы");
  });
});
