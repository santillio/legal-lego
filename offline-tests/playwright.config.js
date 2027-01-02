// Настройки прогона. Обычный запуск — run-tests.bat (Windows) или `npm run test:offline` (репозиторий).
const fs = require("node:fs");
const path = require("node:path");
const { defineConfig } = require("playwright/test");

/** На Windows берём установленный Edge или Chrome: скачивать браузер не нужно. Выбрать вручную: BROWSER=chrome. */
function channel() {
  if (process.env.BROWSER) return process.env.BROWSER;
  if (process.platform !== "win32") return undefined;
  const roots = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  const has = (p) => roots.some((r) => fs.existsSync(path.join(r, p)));
  if (has("Microsoft\\Edge\\Application\\msedge.exe")) return "msedge";
  if (has("Google\\Chrome\\Application\\chrome.exe")) return "chrome";
  return undefined;
}

module.exports = defineConfig({
  testDir: path.join(__dirname, "tests"),
  // Не *.test.js: такие файлы подхватил бы vitest основного набора.
  testMatch: "*.pw.js",
  outputDir: path.join(__dirname, "test-results"),
  fullyParallel: true,
  timeout: 90_000,
  expect: { timeout: 7_000 },
  retries: 0,
  reporter: [["list"], ["html", { outputFolder: path.join(__dirname, "report"), open: "never" }]],
  use: {
    channel: channel(),
    offline: true,
    viewport: { width: 1300, height: 900 },
    locale: "ru-RU",
    timezoneId: "Asia/Almaty",
    acceptDownloads: true,
    actionTimeout: 10_000,
    screenshot: "only-on-failure",
    trace: "off",
  },
});
