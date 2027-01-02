// Собирает автотесты офлайн-версии в архив для Windows: dist/legal-lego-offline-tests.zip.
// Внутри свой node.exe и Playwright, поэтому на компьютере ничего не ставится и не докачивается.
// Нужны интернет (один раз, за node.exe), unzip и zip.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";

const NODE = "v22.24.0";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const name = "legal-lego-offline-tests";
const tmp = await mkdtemp(path.join(tmpdir(), "offline-tests-"));
const kit = path.join(tmp, name);

execFileSync(process.execPath, [path.join(root, "scripts/offline-fixtures.mjs")], { stdio: "inherit" });
await mkdir(kit);
for (const f of ["run.js", "playwright.config.js", "fixtures.json", "tests"]) await cp(path.join(root, "offline-tests", f), path.join(kit, f), { recursive: true });
// Для Windows: переводы строк CRLF, у текста с кириллицей — BOM, чтобы любой Блокнот прочёл.
const crlf = async (f, bom) => writeFile(path.join(kit, f), bom + (await readFile(path.join(root, "offline-tests", f), "utf8")).replace(/\r?\n/g, "\r\n"));
await crlf("run-tests.bat", "");
await crlf("README.txt", "\uFEFF");
for (const m of ["playwright", "playwright-core"]) await cp(path.join(root, "node_modules", m), path.join(kit, "node_modules", m), { recursive: true });

const zip = `node-${NODE}-win-x64.zip`;
const get = async (f) => {
  const r = await fetch(`https://nodejs.org/dist/${NODE}/${f}`);
  if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
};
const [bin, sums] = await Promise.all([get(zip), get("SHASUMS256.txt")]);
const want = sums.toString().split("\n").find((l) => l.endsWith(`  ${zip}`))?.split(" ")[0];
if (!want || createHash("sha256").update(bin).digest("hex") !== want) throw new Error(`${zip}: контрольная сумма не сошлась`);
await writeFile(path.join(tmp, zip), bin);
const inZip = zip.replace(/\.zip$/, "");
execFileSync("unzip", ["-q", "-j", path.join(tmp, zip), `${inZip}/node.exe`, `${inZip}/LICENSE`, "-d", kit]);
await rename(path.join(kit, "LICENSE"), path.join(kit, "node-LICENSE.txt"));

const out = path.join(root, "dist", `${name}.zip`);
await mkdir(path.dirname(out), { recursive: true });
await rm(out, { force: true });
execFileSync("zip", ["-q", "-r", "-9", out, name], { cwd: tmp });
await rm(tmp, { recursive: true, force: true });
console.log(path.relative(root, out));
