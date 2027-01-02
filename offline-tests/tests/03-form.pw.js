// Анкета: черновики, проверки, правка прямо в документе, копирование, печать.
const { test, expect, FIX, open, field, downloadBtn, fillForm, downloadDocx } = require("./helpers");

const ID = "claims-01";
const DOC = FIX.docs.find((d) => d.id === ID);
const route = `#/d/${ID}`;
const sheet = (page) => page.locator("article.sheet");

test.describe("Черновик", () => {
  test("введённое сохраняется после закрытия и перезапуска", async ({ page }) => {
    await open(page, route);
    await field(page, ID, "fromName").fill("ТОО «Проверка Черновика»");
    await field(page, ID, "city").fill("Караганда");
    await page.reload();
    await expect(field(page, ID, "fromName")).toHaveValue("ТОО «Проверка Черновика»");
    await expect(field(page, ID, "city")).toHaveValue("Караганда");
    await expect(sheet(page)).toContainText("ТОО «Проверка Черновика»");
  });

  test("черновик не попадает в другие документы", async ({ page }) => {
    await open(page, route);
    await field(page, ID, "fromName").fill("ТОО «Только Здесь»");
    await page.locator(".pager-next").click();
    await expect(page.locator(".doc-head h1")).not.toHaveText(DOC.title);
    await expect(sheet(page)).not.toContainText("Только Здесь");
    await page.goBack();
    await expect(field(page, ID, "fromName")).toHaveValue("ТОО «Только Здесь»");
  });

  test("анкета стартует пустой", async ({ page }) => {
    await open(page, route);
    for (const k of ["fromName", "fromId", "toName", "contract", "demand"]) await expect(field(page, ID, k)).toHaveValue("");
  });

  test("«Удалить черновик» стирает данные насовсем", async ({ page }) => {
    await open(page, route);
    await field(page, ID, "fromName").fill("Секретное Имя");
    await page.getByRole("button", { name: "Удалить черновик" }).click();
    await expect(field(page, ID, "fromName")).toHaveValue("");
    await page.reload();
    await expect(field(page, ID, "fromName")).toHaveValue("");
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain("Секретное Имя");
  });

  test("«Удалить все мои данные» стирает черновики и настройки", async ({ page }) => {
    await open(page, route);
    await field(page, ID, "fromName").fill("Секретное Имя");
    await page.evaluate(() => { location.hash = "#/legal/storage"; });
    await page.locator(".wipe button").click();
    await expect(page.locator(".wipe [role=status]")).not.toBeEmpty();
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("lc-kz:")))).toEqual([]);
    await page.evaluate((r) => { location.hash = r; }, route);
    await expect(field(page, ID, "fromName")).toHaveValue("");
  });

  test("испорченный черновик не роняет страницу", async ({ page }) => {
    for (const bad of ["{не json", "null", "[]", '"строка"', '{"fromName":null,"date":"абв"}']) {
      await open(page, route, { storage: { [`lc-kz:draft2:${ID}`]: bad } });
      await expect(sheet(page), bad).toBeVisible();
      await expect(page.locator(".crash"), bad).toHaveCount(0);
      await field(page, ID, "city").fill("Астана");
      await expect(sheet(page), bad).toContainText("Астана");
    }
  });
});

test.describe("Проверки анкеты", () => {
  test("пустой документ скачать нельзя, и написано почему", async ({ page }) => {
    await open(page, route);
    await expect(downloadBtn(page)).toBeDisabled();
    await expect(page.locator(".dl-why")).toBeVisible();
  });

  test("неверный БИН: ошибка и запрет скачивания, верный — всё снимается", async ({ page }) => {
    await open(page, "#/d/claims-02");
    const doc = FIX.docs.find((d) => d.id === "claims-02");
    await fillForm(page, doc.tpl, doc.values);
    await expect(downloadBtn(page)).toBeEnabled();
    const bin = field(page, doc.tpl, "fromBin");
    const good = doc.values.fromBin;
    await bin.fill(good.slice(0, 11) + ((+good[11] + 1) % 10));
    await expect(page.locator(".notes .err")).toBeVisible();
    await expect(downloadBtn(page)).toBeDisabled();
    await bin.fill(good);
    await expect(page.locator(".notes .err")).toHaveCount(0);
    await expect(downloadBtn(page)).toBeEnabled();
  });

  test("странные числа и даты не роняют документ", async ({ page }) => {
    await open(page, "#/d/claims-02");
    const doc = FIX.docs.find((d) => d.id === "claims-02");
    await fillForm(page, doc.tpl, doc.values);
    for (const v of ["0", "-5", "0.001", "99999999999999999999", "1e21", ""]) {
      await field(page, doc.tpl, "debt").fill(v);
      await expect(page.locator(".crash"), v).toHaveCount(0);
      expect(await sheet(page).innerText(), v).not.toMatch(/undefined|NaN|Infinity/);
    }
    for (const v of ["0001-01-01", "9999-12-31", ""]) {
      await field(page, doc.tpl, "due").fill(v);
      await expect(page.locator(".crash"), v).toHaveCount(0);
      expect(await sheet(page).innerText(), v).not.toMatch(/undefined|NaN|Infinity/);
    }
  });

  test("введённый HTML остаётся текстом", async ({ page }) => {
    await open(page, route);
    const evil = `<img src=x onerror="window.__x=1"><b>ТОО</b>`;
    await field(page, ID, "fromName").fill(evil);
    await expect(sheet(page)).toContainText(evil);
    await expect(sheet(page).locator("img")).toHaveCount(0);
    expect(await page.evaluate(() => window.__x)).toBeUndefined();
  });
});

test.describe("Правка прямо в документе", () => {
  const place = (page, text) => sheet(page).locator(".fld", { hasText: text }).first();
  const editor = (page) => sheet(page).locator(".inline-edit :is(input:not([type=checkbox]), textarea)");

  test("клик, ввод, Enter: меняются и документ, и анкета", async ({ page }) => {
    await open(page, route);
    await field(page, ID, "toName").fill("ТОО «Старое»");
    await place(page, "ТОО «Старое»").click();
    await expect(editor(page)).toBeFocused();
    await editor(page).fill("ТОО «Новое»");
    await page.keyboard.press("Enter");
    await expect(editor(page)).toHaveCount(0);
    await expect(field(page, ID, "toName")).toHaveValue("ТОО «Новое»");
    await expect(sheet(page)).not.toContainText("ТОО «Старое»");
  });

  test("Escape отменяет правку", async ({ page }) => {
    await open(page, route);
    await field(page, ID, "toName").fill("ТОО «Старое»");
    await place(page, "ТОО «Старое»").click();
    await editor(page).fill("ТОО «Передумал»");
    await page.keyboard.press("Escape");
    await expect(field(page, ID, "toName")).toHaveValue("ТОО «Старое»");
    await expect(sheet(page)).not.toContainText("Передумал");
  });

  test("«Только в этом месте» не меняет анкету и остальные места", async ({ page }) => {
    // Здесь наименование отправителя стоит и в шапке, и в подписи.
    const doc = FIX.docs.find((d) => d.id === "claims-02");
    await open(page, "#/d/claims-02");
    await fillForm(page, doc.tpl, doc.values);
    const name = doc.values.fromName;
    const places = sheet(page).locator(".fld", { hasText: name });
    const n = await places.count();
    expect(n).toBeGreaterThan(1);
    await places.first().click();
    await sheet(page).locator(".here-toggle input").check();
    await editor(page).fill("Исключение Из Правил");
    await page.keyboard.press("Enter");
    await expect(field(page, doc.tpl, "fromName")).toHaveValue(name);
    await expect(sheet(page).getByText("Исключение Из Правил")).toHaveCount(1);
    await expect(places).toHaveCount(n - 1);
    await page.reload();
    await expect(sheet(page).getByText("Исключение Из Правил")).toHaveCount(1);
  });
});

test.describe("Выгрузка", () => {
  test("«Копировать» отдаёт весь текст документа", async ({ page }) => {
    // Буфер обмена компьютера не трогаем: перехватываем то, что страница в него пишет.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async (s) => { window.__copied = s; } } });
    });
    await open(page, route);
    await fillForm(page, ID, DOC.values);
    await page.getByRole("button", { name: "Копировать" }).click();
    await expect(page.locator(".form [role=status]")).toHaveText("Текст скопирован.");
    const text = await page.evaluate(() => window.__copied);
    for (const k of ["fromName", "toName", "contract", "demand", "clause"]) expect(text).toContain(DOC.values[k]);
  });

  test("если браузер запретил копирование, страница об этом говорит", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("нет прав")) } });
    });
    await open(page, route);
    await page.getByRole("button", { name: "Копировать" }).click();
    await expect(page.locator(".form [role=status]")).toContainText("не дал скопировать");
  });

  test("печать: на бумагу идёт только документ", async ({ page }) => {
    await page.addInitScript(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
    await open(page, route);
    await fillForm(page, ID, DOC.values);
    await page.getByRole("button", { name: "Печать" }).click();
    expect(await page.evaluate(() => window.__printed)).toBe(1);
    await page.emulateMedia({ media: "print" });
    await expect(sheet(page)).toBeVisible();
    for (const s of [".site-head", ".site-foot", ".form", ".notes", ".pager", ".watcher", ".doc-head"])
      await expect(page.locator(s), `${s} попадёт на бумагу`).toBeHidden();
  });

  test("имя файла .docx латиницей и с датой", async ({ page }) => {
    await open(page, route);
    await fillForm(page, ID, DOC.values);
    const { name } = await downloadDocx(page);
    expect(name).toMatch(/^[a-z0-9-]+_\d{4}-\d\d-\d\d\.docx$/);
  });
});
