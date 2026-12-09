/**
 * Нормы, которые поправил Adilet Watcher и которые ждут проверки юриста.
 * Признак — источник «Adilet Watcher: …» в src/core/norms.ts; «было» — поле was.
 */
import acts from "../../watcher/acts.json";
import { NORMS, normKk, type Norm, type NormId } from "./norms";
import { SPECS } from "./specs";
import type { Lang } from "./i18n";

export interface Pending {
  id: string;
  cite: string;
  reason: string;
  was?: string;
  now?: string;
  docs: string[];
  url?: string;
}

const byWatcher = (n: Norm) => String(n.source ?? "").startsWith("Adilet Watcher");

/** Номер акта на adilet по названию акта в norms.ts (ГК делится на части по номеру статьи). */
function ngrOf(n: Norm): string | undefined {
  const list = (acts as { acts: { key: string; ngr: string; normActs: string[] }[] }).acts;
  if (n.act === "Гражданский кодекс РК") {
    const no = Number((/ст\.\s*(\d+)/.exec(n.article ?? "") ?? [])[1]);
    return list.find((a) => a.key === (no >= 406 ? "gkS" : "gkG"))?.ngr;
  }
  return list.find((a) => a.normActs.includes(n.act))?.ngr;
}

/** Причина правки робота по-казахски (робот пишет её по-русски по одному из четырёх шаблонов). */
const REASON_KK: [RegExp, (...m: string[]) => string][] = [
  [/^текст ст\. (\S+) изменился \(редакция ([\d.]+)\), цитата заменена — сверьте$/, (_, a, d) => `${a}-баптың мәтіні өзгерді (${d} редакциясы), дәйексөз ауыстырылды — салыстырыңыз`],
  [/^норма перенесена: ст\. (\S+) → ст\. (\S+) \(редакция ([\d.]+)\)$/, (_, a, b, d) => `норма ауыстырылды: ${a}-бап → ${b}-бап (${d} редакциясы)`],
  [/^статьи (\S+) нет в редакции ([\d.]+): исключена или перенумерована — найдите норму$/, (_, a, d) => `${d} редакциясында ${a}-бап жоқ: алып тасталған немесе нөмірі өзгерген — норманы табыңыз`],
  [/^акт не действует \(статус (\S+)\)$/, (_, s) => `акт күшін жойған (мәртебесі ${s})`],
];
export function reasonKk(r: string): string {
  for (const [re, f] of REASON_KK) {
    const m = r.match(re);
    if (m) return f(...m);
  }
  return r;
}

/** Сколько норм с цитатой в шаблонах. */
export const quotesTotal = () => (Object.values(NORMS) as Norm[]).filter((n) => n.quote).length;

export function watcherPending(lang: Lang = "ru"): Pending[] {
  return (Object.values(NORMS) as Norm[]).filter(byWatcher).map((n) => {
    const ngr = ngrOf(n);
    return {
      id: n.id,
      cite: (lang === "kk" ? normKk(n.id as NormId).cite : undefined) ?? n.cite ?? `${n.act}, ${n.article ?? ""}`,
      reason: ((r) => (lang === "kk" ? reasonKk(r) : r))(String(n.source).replace(/^Adilet Watcher:\s*/, "")),
      was: n.was,
      now: n.quote,
      docs: SPECS.filter((s) => s.basis?.includes(n.id as NormId)).map((s) => s.doc),
      url: ngr ? `https://adilet.zan.kz/${lang === "kk" ? "kaz" : "rus"}/docs/${ngr}` : undefined,
    };
  });
}

/** Пословное сравнение «было/стало»: изменённые слова (и запятые при них) подсвечиваются. */
export type Part = { text: string; changed?: boolean };
export function wordDiff(a: string, b: string): { was: Part[]; now: Part[] } {
  const A = a.split(/(\s+)/), B = b.split(/(\s+)/);
  const n = A.length, m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const was: Part[] = [], now: Part[] = [];
  const push = (arr: Part[], text: string, changed: boolean) => {
    const last = arr[arr.length - 1];
    if (last && !!last.changed === changed) last.text += text;
    else arr.push(changed ? { text, changed } : { text });
  };
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) { push(was, A[i], false); push(now, B[j], false); i++; j++; }
    else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) { push(now, B[j], !/^\s+$/.test(B[j])); j++; }
    else { push(was, A[i], !/^\s+$/.test(A[i])); i++; }
  }
  return { was, now };
}
