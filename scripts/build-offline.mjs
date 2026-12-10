// Собирает офлайн-версию в один файл dist/legal-lego.html (без сервера, без установки).
import { build, transform } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));

const result = await build({
  entryPoints: [path.join(root, "src/offline/main.tsx")],
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  jsx: "automatic",
  write: false,
  alias: { "@": path.join(root, "src") },
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "none",
});

const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
// Тот же скрипт темы и языка, что у сайта: один источник — src/app/boot.ts.
const bootTs = await transform(await readFile(path.join(root, "src/app/boot.ts"), "utf8"), { loader: "ts", format: "esm" });
const { bootScript: themeBoot } = await import(`data:text/javascript,${encodeURIComponent(bootTs.code)}`);
const css = (await readFile(path.join(root, "src/app/fonts.css"), "utf8")) + (await readFile(path.join(root, "src/app/globals.css"), "utf8"));

const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Legal Lego — юридические документы по праву РК</title>
<script>${themeBoot}</script>
<style>${css}</style>
</head>
<body>
<div id="root"><p style="padding:24px;font:16px system-ui">Загрузка… Если страница не открылась, включите JavaScript.</p></div>
<script>${js}</script>
<!-- legal-lego ${pkg.version} -->
</body>
</html>
`;

await mkdir(path.join(root, "dist"), { recursive: true });
const out = path.join(root, "dist/legal-lego.html");
await writeFile(out, html);
console.log(`${path.relative(root, out)}: ${(html.length / 1024).toFixed(0)} KB`);
