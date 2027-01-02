// Каждый документ каталога, на двух языках, каждый вид: анкета заполняется, текст собирается, .docx скачивается и цел.
const { test, expect, FIX, GARBAGE, open, field, downloadBtn, fillForm, downloadDocx } = require("./helpers");

const squash = (s) => s.replace(/\s+/g, " ").trim();

for (const lang of ["ru", "kk"]) {
  test.describe(`Документы (${lang})`, () => {
    for (const d of FIX.docs.filter((x) => x.tpl)) {
      test(`${d.id} ${d.title}`, async ({ page }) => {
        await open(page, `#/d/${d.id}`, { lang });
        const sheet = page.locator("article.sheet");
        await expect(sheet).toBeVisible();

        const variant = field(page, d.tpl, "variant");
        const variants = (await variant.count()) ? await variant.locator("option").evaluateAll((os) => os.map((o) => o.value)) : [null];
        for (const v of variants) {
          const where = v ? `вид «${v}»` : "документ";
          if (v) await variant.selectOption(v);
          await fillForm(page, d.tpl, d.values, v ? new Set([`${d.tpl}-variant`]) : undefined);

          const text = await sheet.innerText();
          expect.soft(text, where).not.toMatch(GARBAGE);
          expect.soft(await sheet.locator(".blank").allInnerTexts(), `${where}: анкета заполнена, а в тексте остались пустые места`).toEqual([]);
          expect.soft(await page.locator(".notes .err").allInnerTexts(), `${where}: ошибки на правильных данных`).toEqual([]);
          if (await downloadBtn(page).isDisabled()) {
            expect.soft(false, `${where}: кнопка «Скачать .docx» не включилась`).toBe(true);
            continue;
          }
          const docx = await downloadDocx(page);
          expect.soft(docx.text, `${where}: .docx`).not.toMatch(GARBAGE);
          // В Word попало то же, что на экране: сверяем введённые короткие значения.
          const onScreen = squash(text), inWord = squash(docx.text);
          const lost = Object.values(d.values).filter((x) => x && x.length > 5 && !x.includes("\n") && onScreen.includes(squash(x)) && !inWord.includes(squash(x)));
          expect.soft(lost, `${where}: есть на экране, но пропало в .docx`).toEqual([]);
        }
      });
    }
  });
}
