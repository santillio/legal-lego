// Данные для автотестов офлайн-версии → offline-tests/fixtures.json: документы, примеры анкет, гайды, правовые страницы.
import { build } from "esbuild";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const r = await build({
  stdin: {
    resolveDir: root,
    loader: "ts",
    contents: `
      import { catalogFor } from "./src/core/catalog";
      import { defaults } from "./src/core/doc";
      import { GUIDES } from "./src/core/guides";
      import { LEGAL_PAGES } from "./src/core/legal";
      import { getTemplate, templateFor } from "./src/core/templates";
      export const data = {
        docs: catalogFor("ru").DOCS.map((d) => {
          const id = templateFor(d);
          const t = id && getTemplate(id);
          return t ? { id: d.id, title: d.title, tpl: id, values: defaults(t) } : { id: d.id, title: d.title };
        }),
        guides: GUIDES.map((g) => ({ id: g.id, title: g.title })),
        legal: LEGAL_PAGES.map((p) => p.id),
      };`,
  },
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  alias: { "@": path.join(root, "src") },
  logLevel: "warning",
});
const { data } = await import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].contents).toString("base64")}`);
await writeFile(path.join(root, "offline-tests/fixtures.json"), JSON.stringify(data, null, 1));
console.log(`offline-tests/fixtures.json: документов ${data.docs.length}, гайдов ${data.guides.length}`);
