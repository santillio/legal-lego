// Сверка норм юристом: issue с решениями → правка norms.ts и kk/norms.ts, текст pull request.
// Запуск (из .github/workflows/norm-review.yml): node scripts/norm-review/apply.mjs <тело-issue.md> <номер issue> <папка вывода>
// Пишет в папку вывода: pr-body.md, changed (1/0), summary.txt. В main ничего не вливает.
import fs from "node:fs";
import path from "node:path";
import { loadProject, P } from "../adilet-watcher/project.mjs";
import { applyDecisions, parseIssue } from "./lib.mjs";

const [bodyFile, issue, out = "review-out"] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const decisions = parseIssue(fs.readFileSync(bodyFile, "utf8"));
if (!decisions.length) {
  fs.writeFileSync(path.join(out, "changed"), "0");
  fs.writeFileSync(path.join(out, "summary.txt"), "В issue нет решений (блока JSON от страницы сверки).");
  console.log("решений нет");
  process.exit(0);
}
const { NORMS } = await loadProject();
const files = { norms: fs.readFileSync(P("src/core/norms.ts"), "utf8"), kk: fs.readFileSync(P("src/core/kk/norms.ts"), "utf8") };
const today = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10); // по Астане
const res = applyDecisions(files, decisions, NORMS, { today, ref: `issue #${issue}` });
fs.writeFileSync(P("src/core/norms.ts"), res.norms);
fs.writeFileSync(P("src/core/kk/norms.ts"), res.kk);
fs.writeFileSync(path.join(out, "result.json"), JSON.stringify(res, null, 1));
fs.writeFileSync(path.join(out, "changed"), res.applied.length ? "1" : "0");
const ok = res.applied.filter((a) => a.action === "ok").length, fix = res.applied.length - ok;
fs.writeFileSync(path.join(out, "summary.txt"), `Сверено: ${ok}, исправлено: ${fix}, не применено: ${res.skipped.length}` + (res.skipped.length ? `\n${res.skipped.map((s) => `- ${s.id} (${s.lang}): ${s.why}`).join("\n")}` : ""));
console.log(fs.readFileSync(path.join(out, "summary.txt"), "utf8"));
