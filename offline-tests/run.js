/**
 * Запуск автотестов офлайн-версии. Интернет не нужен.
 *
 *   run-tests.bat                          — найдёт файл сам или спросит путь
 *   run-tests.bat "C:\путь\legal-lego.html" — путь явно (или перетащите файл на run-tests.bat)
 *   run-tests.bat --grep Черновик          — только тесты с этим словом в названии
 *
 * Путь запоминается в path.txt рядом; его можно править блокнотом.
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const readline = require("node:readline/promises");
const { spawn, spawnSync } = require("node:child_process");

const here = __dirname;
const memo = path.join(here, "path.txt");
const clean = (s) => s.replace(/^\uFEFF/, "").trim().replace(/^["']|["']$/g, "").trim();

/** Файл или папка, в которой он лежит → полный путь к файлу; null, если такого нет. */
function asFile(p) {
  if (!p) return null;
  const full = path.resolve(p);
  const st = fs.statSync(full, { throwIfNoEntry: false });
  if (st?.isFile()) return full;
  if (st?.isDirectory() && fs.existsSync(path.join(full, "legal-lego.html"))) return path.join(full, "legal-lego.html");
  return null;
}

async function resolveFile(arg) {
  // Путь указан явно, но файла нет — говорим об этом, а не проверяем молча какой-то другой файл.
  const explicit = arg || process.env.LEGAL_LEGO_FILE;
  if (explicit) {
    const f = asFile(clean(explicit));
    if (!f) console.log(`Файл не найден: ${explicit}`);
    if (f || !process.stdin.isTTY) return f;
  } else {
    const saved = fs.existsSync(memo) ? clean(fs.readFileSync(memo, "utf8")) : "";
    if (saved) {
      const f = asFile(saved);
      if (f) return f;
      console.log(`В path.txt указан файл, которого нет: ${saved}`);
    } else {
      const near = asFile(path.join(here, "legal-lego.html")) ?? asFile(path.join(here, "..", "legal-lego.html"));
      if (near) return near;
    }
  }
  if (!process.stdin.isTTY) return null;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (;;) {
      const a = clean(await rl.question("Путь к legal-lego.html (можно перетащить файл в это окно) и Enter: "));
      const f = asFile(a);
      if (f) return f;
      console.log("Такого файла нет, попробуйте ещё раз.");
    }
  } finally {
    rl.close();
  }
}

(async () => {
  const args = process.argv.slice(2);
  const first = args[0] && !args[0].startsWith("-") ? args.shift() : undefined;
  const file = await resolveFile(first);
  if (!file) {
    console.error("Не указан путь к legal-lego.html.");
    process.exit(2);
  }
  if (!fs.readFileSync(file, "utf8").includes("<!-- legal-lego ")) {
    console.error(`Это не офлайн-версия Legal Lego: ${file}`);
    process.exit(2);
  }
  // Запоминаем только в скачанном наборе: в репозитории путь передаёт npm-скрипт.
  if (fs.existsSync(path.join(here, "node_modules"))) fs.writeFileSync(memo, file);

  console.log(`\nПроверяю файл: ${file}\nИнтернет для браузера отключён. Полный прогон занимает несколько минут.\n`);
  const cli = path.join(path.dirname(require.resolve("playwright/package.json")), "cli.js");
  const run = spawnSync(process.execPath, [cli, "test", "-c", path.join(here, "playwright.config.js"), ...args], {
    stdio: "inherit",
    cwd: here,
    env: { ...process.env, LEGAL_LEGO_FILE: file },
  });
  const report = path.join(here, "report", "index.html");
  console.log(run.status === 0 ? "\nВСЁ ПРОШЛО." : "\nЕСТЬ УПАВШИЕ ТЕСТЫ: подробности и скриншоты в отчёте.");
  console.log(`Отчёт: ${report}`);
  if (os.platform() === "win32" && !process.env.CI && fs.existsSync(report)) spawn("explorer.exe", [report], { detached: true, stdio: "ignore" }).unref();
  process.exit(run.status ?? 1);
})();
