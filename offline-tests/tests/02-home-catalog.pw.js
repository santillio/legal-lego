// Главная (новости без сети), каталог и поиск, нормативная база, гайды.
const { test, expect, FIX, open, hash } = require("./helpers");

const DAY = 864e5;

test.describe("Новости без интернета", () => {
  // Файл скачивают один раз и открывают через месяцы: вшитая лента не должна исчезать со временем.
  for (const [name, days] of [["сегодня", 0], ["через месяц", 30], ["через год", 365]]) {
    test(`лента не пустая: ${name}`, async ({ page }) => {
      await page.clock.setFixedTime(new Date(Date.now() + days * DAY));
      await open(page);
      await expect(page.locator(".nf-title")).toBeVisible();
      expect(await page.locator(".nf-item").count(), "в ленте нет ни одной записи").toBeGreaterThan(0);
    });
  }

  test("вкладки рубрик и фильтр «касается шаблонов»", async ({ page }) => {
    await open(page);
    // Если вшитые новости старше двух недель, доходим до них кнопкой «Показать предыдущие две недели».
    for (let i = 0; i < 60 && !(await page.locator(".nf-item").count()); i++) await page.locator(".nf-more button").click();
    for (const tab of await page.locator(".nf-tabs button").all()) {
      await tab.click();
      await expect(tab).toHaveAttribute("aria-pressed", "true");
      expect(await page.locator(".nf-item").count(), await tab.innerText()).toBeGreaterThan(0);
    }
    await page.locator(".nf-tabs button").first().click();
    await page.locator(".nf-filter input").first().check();
    expect(await page.locator(".nf-item:not(.nf-k-service)").count()).toBe(await page.locator(".nf-item:not(.nf-k-service) .nf-touch").count());
    await page.reload();
    await expect(page.locator(".nf-filter input").first(), "фильтр не сохранился").toBeChecked();
  });

  test("значок Adilet Watcher честно пишет, что связи нет", async ({ page }) => {
    await open(page);
    await page.locator(".watcher-btn").click();
    await expect(page.locator(".watcher-card")).toContainText("Нет связи с роботом");
    await expect(page.locator(".watcher-card")).not.toContainText("Загружаю");
    await page.locator(".watcher-x").click();
    await expect(page.locator(".watcher-card")).toHaveCount(0);
  });
});

test.describe("Каталог", () => {
  test("в каталоге те же документы, что в наборе тестов", async ({ page }) => {
    await open(page, "#/documents");
    const ids = await page.locator(".doc-row").evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href").slice(4)))]);
    // Не сошлось — файл и набор тестов из разных версий: скачайте свежие оба.
    expect(ids.sort()).toEqual(FIX.docs.map((d) => d.id).sort());
  });

  for (const [lang, q] of [["ru", "доверенность"], ["kk", "сенімхат"]]) {
    test(`поиск с главной открывает каталог с результатами (${lang})`, async ({ page }) => {
      await open(page, "#/", { lang });
      await page.locator("#nf-q").fill(q);
      await page.keyboard.press("Enter");
      await expect(page.locator(".results-h")).toBeVisible();
      expect(await page.locator(".doc-row").count()).toBeGreaterThan(0);
      await expect(page.locator(".search-bar input")).toHaveValue(q);
    });
  }

  test("поиск: регистр, пробелы, ничего не найдено, очистка", async ({ page }) => {
    await open(page, "#/documents");
    const input = page.locator(".search-bar input");
    const count = async (q) => {
      await input.fill(q);
      await expect(page.locator(".results-h")).toBeVisible();
      return page.locator(".doc-row").count();
    };
    const n = await count("претензия");
    expect(n).toBeGreaterThan(0);
    expect(await count("ПРЕТЕНЗИЯ")).toBe(n);
    expect(await count("  претензия  ")).toBe(n);
    expect(await count("ъъъщщщ")).toBe(0);
    await expect(page.locator(".empty")).toBeVisible();
    await count("(*[\\"); // спецсимволы не роняют страницу
    await input.fill("");
    await expect(page.locator(".cat-section").first()).toBeVisible();
  });

  test("каждый документ находится по своему названию", async ({ page }) => {
    await open(page, "#/documents");
    const lost = [];
    for (const d of FIX.docs) {
      await page.locator(".search-bar input").fill(d.title);
      if (!(await page.locator(`.doc-row[href="#/d/${d.id}"]`).count())) lost.push(`${d.id} ${d.title}`);
    }
    expect(lost).toEqual([]);
  });

  test("переход к отрасли: по ссылке с главной и из меню слева", async ({ page }) => {
    await open(page);
    const link = page.locator(".nf-branches a").nth(3);
    const id = (await link.getAttribute("href")).split("b=")[1];
    await link.click();
    await expect(page.locator(`#branch-${id}`)).toBeInViewport();
    const last = page.locator(".cat-nav li button:enabled").last();
    const title = await last.locator(".t").innerText();
    await last.click();
    await expect(page.locator(".cat-section h2", { hasText: title }).first()).toBeInViewport();
  });

  test("разрез по видам документов и фильтр «сверенные»", async ({ page }) => {
    await open(page, "#/documents");
    await page.locator(".view-switch button").nth(1).click();
    await expect(page.locator("[id^='type-']").first()).toBeVisible();
    await page.locator(".chips button").nth(1).click();
    expect(await page.locator(".doc-row").count()).toBeGreaterThan(0);
    await expect(page.locator(".doc-row .badge-check")).toHaveCount(0);
  });
});

test.describe("Нормативная база и гайды", () => {
  test("поиск акта и фильтр по виду", async ({ page }) => {
    await open(page, "#/laws");
    const all = await page.locator(".law").count();
    await page.locator(".search-bar input").fill("гражданский кодекс");
    await expect.poll(() => page.locator(".law").count()).toBeLessThan(all);
    expect(await page.locator(".law").count()).toBeGreaterThan(0);
    await page.locator(".search-bar input").fill("");
    await page.locator(".chips button").nth(1).click();
    await expect(page.locator(".law-group")).toHaveCount(1);
  });

  test("все гайды открываются из списка", async ({ page }) => {
    await open(page, "#/guides");
    for (const g of FIX.guides) {
      await page.locator(`main a[href="#/g/${g.id}"]`).first().click();
      await expect(page.locator(".guide-head h1")).toHaveText(g.title);
      expect(await page.locator(".g-steps > li").count(), g.id).toBeGreaterThan(0);
      expect(await hash(page)).toBe(`#/g/${g.id}`);
      await page.goBack();
    }
  });
});
