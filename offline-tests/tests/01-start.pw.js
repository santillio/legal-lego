// Запуск файла: открывается двойным кликом из любой папки, ничего не тянет из сети, меню и адреса работают.
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { test, expect, FILE, URL0, FIX, GARBAGE, open, hash } = require("./helpers");

const ROUTES = ["#/", "#/documents", "#/guides", "#/laws", "#/watcher", ...FIX.legal.map((id) => `#/legal/${id}`)];

test.describe("Запуск", () => {
  test("файл открывается без интернета", async ({ page }) => {
    await page.goto(URL0);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("#root")).not.toContainText("Загрузка…");
  });

  test("файл открывается из папки с кириллицей, пробелами и знаком #", async ({ page }, info) => {
    const copy = info.outputPath("Мои документы #1", "legal-lego (1).html");
    fs.mkdirSync(path.dirname(copy), { recursive: true });
    fs.copyFileSync(FILE, copy);
    await page.goto(pathToFileURL(copy).href);
    await page.locator(".main-nav a").nth(1).click();
    await expect(page.locator(".doc-row").first()).toBeVisible();
  });

  test("стили, скрипты и шрифты вшиты в файл", async ({ page }) => {
    await open(page);
    const outside = await page.evaluate(() =>
      [...document.querySelectorAll("script[src], link[href], img[src], iframe[src]")].map((e) => e.src || e.href).filter((u) => !u.startsWith("data:")));
    expect(outside).toEqual([]);
    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      const all = [...document.fonts];
      return { total: all.length, loaded: all.filter((f) => f.status === "loaded").length, broken: all.filter((f) => f.status === "error").length };
    });
    expect(fonts.total).toBeGreaterThan(0);
    expect(fonts.loaded).toBeGreaterThan(0);
    expect(fonts.broken).toBe(0);
  });

  test("офлайн-файл не предлагает скачать сам себя", async ({ page }) => {
    await open(page);
    await expect(page.locator(".site-foot")).toBeVisible();
    await expect(page.locator(".foot-offline")).toHaveCount(0);
  });

  test("плашка первого визита закрывается и больше не появляется", async ({ page }) => {
    await open(page, "#/", { notice: false });
    await page.locator(".notice button").click();
    await expect(page.locator(".notice")).toHaveCount(0);
    await page.reload();
    await expect(page.locator(".site-head")).toBeVisible();
    await expect(page.locator(".notice")).toHaveCount(0);
  });
});

test.describe("Навигация", () => {
  test("все пункты меню открывают свой раздел", async ({ page }) => {
    await open(page);
    for (const [i, sel] of [[1, ".doc-row"], [2, "a[href^='#/g/']"], [3, ".law"], [0, "#home-docs-h"]]) {
      const link = page.locator(".main-nav a").nth(i);
      await link.click();
      await expect(page.locator(`main ${sel}`).first()).toBeVisible();
      await expect(link).toHaveAttribute("aria-current", "page");
    }
  });

  test("кнопки браузера «Назад» и «Вперёд»", async ({ page }) => {
    await open(page);
    await page.locator(".main-nav a").nth(1).click();
    await page.locator(".doc-row").first().click();
    await expect(page.locator("article.sheet")).toBeVisible();
    await page.goBack();
    await expect(page.locator(".doc-row").first()).toBeVisible();
    await page.goBack();
    await expect(page.locator("#home-docs-h")).toBeVisible();
    await page.goForward();
    await expect(page.locator(".doc-row").first()).toBeVisible();
  });

  test("обновление страницы (F5) оставляет на том же документе", async ({ page }) => {
    await open(page, "#/d/claims-01");
    const title = await page.locator(".doc-head h1").innerText();
    await page.reload();
    await expect(page.locator(".doc-head h1")).toHaveText(title);
  });

  test("несуществующий адрес не роняет страницу", async ({ page }) => {
    for (const r of ["#/d/net-takogo", "#/g/net-takogo", "#/legal/net-takogo", "#/абракадабра", "#/d/%E0%A4%A"]) {
      await open(page, r);
      await expect(page.locator("main h1"), r).toBeVisible();
      await expect(page.locator(".crash"), r).toHaveCount(0);
    }
  });

  test("«К содержанию» (Tab, Enter) не выкидывает с документа на главную", async ({ page }) => {
    await open(page, "#/d/claims-01");
    await page.locator("a.skip").focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    await expect(page.locator("article.sheet"), "вместо документа открылась другая страница").toBeVisible();
  });

  for (const lang of ["ru", "kk"]) {
    test(`внутренние ссылки ведут на существующие страницы (${lang})`, async ({ page }) => {
      const known = new Set([...ROUTES, ...FIX.docs.map((d) => `#/d/${d.id}`), ...FIX.guides.map((g) => `#/g/${g.id}`)]);
      const bad = new Set();
      await open(page, "#/", { lang });
      for (const r of [...ROUTES, ...FIX.guides.map((g) => `#/g/${g.id}`)]) {
        await page.evaluate((h) => { location.hash = h; }, r);
        await expect(page.locator("main h1")).toBeVisible();
        const links = await page.locator("#root a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
        for (const h of links) {
          if (h === "#main" || /^https:\/\//.test(h ?? "")) continue;
          if (!known.has((h ?? "").split("?")[0])) bad.add(`${r} → ${h}`);
        }
      }
      expect([...bad]).toEqual([]);
    });
  }

  test("внешние ссылки открываются в новой вкладке, а не вместо приложения", async ({ page }) => {
    await open(page);
    const bad = [];
    for (const r of [...ROUTES, "#/d/claims-01"]) {
      await page.evaluate((h) => { location.hash = h; }, r);
      await expect(page.locator("main h1")).toBeVisible();
      bad.push(...(await page.locator("#root a[href^='http']:not([target='_blank'])").evaluateAll((as, p) => as.map((a) => `${p} → ${a.href}`), r)));
    }
    expect(bad).toEqual([]);
  });
});

test.describe("Экран", () => {
  for (const [name, width] of [["телефон 390", 390], ["планшет 820", 820], ["ноутбук 1300", 1300]]) {
    test(`нет горизонтальной прокрутки: ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const bad = [];
      for (const lang of ["ru", "kk"]) {
        await open(page, "#/", { lang });
        for (const r of [...ROUTES, "#/d/claims-02", "#/d/contracts-01", `#/g/${FIX.guides[0].id}`]) {
          await page.evaluate((h) => { location.hash = h; }, r);
          await expect(page.locator("main h1")).toBeVisible();
          const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          if (extra > 1) bad.push(`${lang} ${r}: шире экрана на ${extra}px`);
        }
      }
      expect(bad).toEqual([]);
    });
  }

  test("тема переключается и сохраняется после перезапуска", async ({ page }) => {
    await open(page);
    const theme = () => page.evaluate(() => document.documentElement.dataset.theme ?? "system");
    const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const btn = page.locator(".site-head button.icon-btn");
    await btn.click();
    expect(await theme()).toBe("light");
    const light = await bg();
    await btn.click();
    expect(await theme()).toBe("dark");
    expect(await bg()).not.toBe(light);
    await page.reload();
    await expect(btn).toBeVisible();
    expect(await theme()).toBe("dark");
    await btn.click();
    expect(await theme()).toBe("system");
  });

  test("язык переключается и сохраняется после перезапуска", async ({ page }) => {
    await open(page, "#/documents");
    const ru = await page.locator("h1").innerText();
    await page.locator(".site-head .lang-switch button[lang='kk']").click();
    await expect(page.locator("h1")).not.toHaveText(ru);
    await page.reload();
    await expect(page.locator("h1")).not.toHaveText(ru);
    await expect(page.locator("html")).toHaveAttribute("lang", "kk");
    await page.locator(".site-head .lang-switch button[lang='ru']").click();
    await expect(page.locator("h1")).toHaveText(ru);
  });

  for (const lang of ["ru", "kk"]) {
    test(`на страницах нет undefined, NaN и сырой разметки (${lang})`, async ({ page }) => {
      await open(page, "#/", { lang });
      for (const r of [...ROUTES, ...FIX.guides.map((g) => `#/g/${g.id}`)]) {
        await page.evaluate((h) => { location.hash = h; }, r);
        await expect(page.locator("main h1")).toBeVisible();
        expect(await hash(page)).toBe(r);
        expect.soft(await page.locator("main").innerText(), r).not.toMatch(GARBAGE);
      }
    });
  }
});
