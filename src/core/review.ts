/**
 * Сверка норм юристом (внутренняя страница /review, в меню и в офлайн-файле её нет).
 * Список — всё, что сейчас стоит с пометкой «проверить»: нормы, которые вернул Adilet Watcher,
 * акты без сверенного статуса и казахские цитаты (перевод, пока не сверен с официальным текстом).
 * Решения юриста уходят в GitHub issue (JSON-блок), workflow norm-review.yml превращает его в pull request.
 */
import { NORMS, normKk, needsCheck, type Norm, type NormId } from "./norms";
import { SPECS } from "./specs";
import { getDoc } from "./catalog";
import { ngrOf } from "./watcher";

export const REVIEW_REPO = "santillio/legal-lego";
/** Метка в теле issue: по ней workflow отличает решения юриста от прочих issue. */
export const REVIEW_MARK = "<!-- norm-review -->";

export type ReviewLang = "ru" | "kk";
export type ReviewKind = "watcher" | "act" | "quote" | "kk";

export interface ReviewItem {
  /** `${id}:${lang}` — ключ решения. */
  key: string;
  id: string;
  lang: ReviewLang;
  kind: ReviewKind;
  cite: string;
  summary: string;
  /** Текст, который сейчас стоит в шаблонах (на языке пункта). */
  text?: string;
  /** Для ҚАЗ: русская цитата (сверена), с которой делался перевод. */
  ru?: string;
  /** Что было до правки робота. */
  was?: string;
  reason?: string;
  docs: { id: string; title: string }[];
  url?: string;
}

export type Action = "ok" | "fix";
export interface Decision {
  id: string;
  lang: ReviewLang;
  action: Action;
  /** Для fix: правильный текст (цитата или название акта). */
  text?: string;
  note?: string;
}

const docsOf = (id: string) =>
  [...new Set(SPECS.filter((s) => s.basis?.includes(id as NormId)).map((s) => s.doc))].map((d) => ({ id: d, title: getDoc(d)?.title ?? d }));

const byWatcher = (n: Norm) => String(n.source ?? "").startsWith("Adilet Watcher");

/** norms — для тестов: реестр, собранный из правленого norms.ts. */
export function reviewItems(norms: Record<string, Norm> = NORMS): ReviewItem[] {
  const all = Object.values(norms) as Norm[];
  const out: ReviewItem[] = [];
  for (const n of all) {
    if (!needsCheck(n, "ru")) continue;
    const ngr = ngrOf(n);
    out.push({
      key: `${n.id}:ru`,
      id: n.id,
      lang: "ru",
      kind: byWatcher(n) && n.quote ? "watcher" : n.quote ? "quote" : "act",
      cite: n.cite ?? (n.article ? `${n.act}, ${n.article}` : n.act),
      summary: n.summary,
      text: n.quote ?? n.act,
      was: n.was,
      reason: n.source?.replace(/^Adilet Watcher:\s*/, ""),
      docs: docsOf(n.id),
      url: ngr ? `https://adilet.zan.kz/rus/docs/${ngr}` : undefined,
    });
  }
  // Сначала то, что вернул Adilet Watcher, потом несверенные цитаты, потом акты целиком.
  const order: Record<ReviewKind, number> = { watcher: 0, quote: 1, act: 2, kk: 3 };
  out.sort((x, y) => order[x.kind] - order[y.kind]);
  // ҚАЗ: только где русская цитата уже сверена — переводить ещё не сверенный текст смысла нет.
  for (const n of all) {
    if (!n.quote || n.quoteCheckedKk || needsCheck(n, "ru")) continue;
    const k = normKk(n.id as NormId);
    if (!k.quote) continue;
    const ngr = ngrOf(n);
    out.push({
      key: `${n.id}:kk`,
      id: n.id,
      lang: "kk",
      kind: "kk",
      cite: k.cite ?? n.cite ?? n.act,
      summary: k.summary ?? n.summary,
      text: k.quote,
      ru: n.quote,
      docs: docsOf(n.id),
      url: ngr ? `https://adilet.zan.kz/kaz/docs/${ngr}` : undefined,
    });
  }
  return out;
}

/** Тело issue: короткий список для глаз и JSON для робота. */
export function issueBody(decisions: Decision[], items: ReviewItem[] = reviewItems()): string {
  const byKey = new Map(items.map((i) => [i.key, i]));
  const line = (d: Decision) => {
    const it = byKey.get(`${d.id}:${d.lang}`);
    const what = d.action === "ok" ? "сверено" : "исправить";
    return `- ${d.lang === "kk" ? "ҚАЗ " : ""}${it?.cite ?? d.id}: ${what}${d.note ? ` (${d.note})` : ""}`;
  };
  return [
    REVIEW_MARK,
    "Решения юриста по нормам на сверке. Робот соберёт из них pull request; в main ничего не попадёт, пока вы не нажмёте Merge.",
    "",
    ...decisions.map(line),
    "",
    "```json",
    JSON.stringify({ v: 1, decisions }),
    "```",
    "",
  ].join("\n");
}

export function issueTitle(decisions: Decision[], date = new Date()): string {
  const d = date.toISOString().slice(0, 10).split("-").reverse().join(".");
  return `Сверка норм юристом: ${decisions.length} ${plural(decisions.length, ["решение", "решения", "решений"])} (${d})`;
}

function plural(n: number, f: [string, string, string]) {
  const a = n % 100, b = n % 10;
  return a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b >= 2 && b <= 4 ? f[1] : f[2];
}

/** Ссылка «новый issue» с заполненными заголовком и текстом. Длинный текст GitHub не примет в адресе. */
export const MAX_URL = 7500;
export function issueUrl(title: string, body: string): string {
  return `https://github.com/${REVIEW_REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

/** Обратный разбор (тот же формат читает scripts/norm-review/apply.mjs). */
export function parseIssue(body: string): Decision[] {
  if (!body.includes(REVIEW_MARK)) return [];
  const m = /```json\s*([\s\S]*?)```/.exec(body);
  if (!m) return [];
  const j = JSON.parse(m[1]);
  return Array.isArray(j?.decisions) ? j.decisions : [];
}
