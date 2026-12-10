// Текст pull request по результату apply.mjs: node scripts/norm-review/body.mjs <папка вывода> <номер issue> <tests: 1|0>
import fs from "node:fs";
import path from "node:path";
import { prBody } from "./lib.mjs";
const [out, issue, tests] = process.argv.slice(2);
const res = JSON.parse(fs.readFileSync(path.join(out, "result.json"), "utf8"));
fs.writeFileSync(path.join(out, "pr-body.md"), prBody(res, { issue, tests: tests === "1" }));
