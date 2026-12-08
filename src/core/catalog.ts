/**
 * Каталог документов и нормативная база.
 * Данные выгружены из «Реестра документов и НПА РК» (статус на 08.12.2026):
 * 10 разделов, 136 типов документов, свод НПА, НП ВС и КС, подзаконные акты.
 * Пометка [проверить] значит: номер статьи или срок не сверены с adilet.zan.kz.
 */
import data from "./registry.json";
import kkData from "./kk/catalog.json";
import type { Lang } from "./i18n";

export interface Category {
  id: string;
  n: number;
  title: string;
  intro: string;
  subs: string[];
}

export interface CatalogDoc {
  id: string;
  title: string;
  cat: string;
  sub: string;
  /** Адресат (для доверенностей — форма). */
  to: string;
  acts: string;
  req: string;
  term: string;
  /** Отрасли права (id из BRANCHES). */
  branches: string[];
  /** id шаблона-конструктора, если он есть. */
  template?: string;
}

export interface Act {
  group: string;
  kind: string;
  title: string;
  url: string;
  req: string;
  status: string;
  use: string;
  cats: string;
  lost: boolean;
}

/** Дата последней проверки актуальности норм и статусов актов. Менять при каждой сверке. */
export const CHECKED_AT = "08.12.2026";

export const CATEGORIES = data.categories as Category[];
export const DOCS = data.docs as CatalogDoc[];

export interface Branch {
  id: string;
  title: string;
}
/** Отрасли права — второй разрез каталога. */
export const BRANCHES = data.branches as Branch[];
export const ACTS = data.acts as Act[];
export const ACT_GROUPS = [...new Set(ACTS.map((a) => a.group))];

export const getDoc = (id: string) => DOCS.find((d) => d.id === id);
export const docByTemplate = (templateId: string) => DOCS.find((d) => d.template === templateId);

/** Нужна ли сверка: в тексте есть пометка [проверить…]. */
export const needsCheck = (s: string) => /\[(проверить|[^\]]*тексеру)/i.test(s);

/** Делит текст на куски и пометки [проверить…], чтобы показать пометки отдельным значком. */
export function splitChecks(s: string): { text: string; check?: boolean }[] {
  const out: { text: string; check?: boolean }[] = [];
  const re = /\[(проверить[^\]]*|[^\]]*тексеру[^\]]*)\]/gi;
  let last = 0;
  for (let m; (m = re.exec(s)); ) {
    if (m.index > last) out.push({ text: s.slice(last, m.index) });
    out.push({ text: m[1], check: true });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ text: s.slice(last) });
  return out;
}

/** Документ сверен полностью, если ни в одном поле нет пометки [проверить]. */
export const docVerified = (d: CatalogDoc) => ![d.acts, d.req, d.term, d.to].some(needsCheck);

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е");

/** Грубая основа слова: отрезаем окончание, чтобы «алименты» нашли «алиментов». */
const stem = (w: string) => (w.length > 5 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w);
const words = (q: string) => norm(q).split(/[\s,.;:«»"()]+/).filter(Boolean).map(stem);

/** Поиск по названию, адресату, НПА и реквизитам. Все слова запроса должны найтись. */
export function searchDocs(q: string, docs: CatalogDoc[] = DOCS, lang: Lang = "ru"): CatalogDoc[] {
  const BR = catalogFor(lang).BRANCHES;
  const ws = words(q);
  if (!ws.length) return docs;
  const scored = docs
    .map((d) => {
      const title = norm(d.title);
      const branches = d.branches.map((b) => BR.find((x) => x.id === b)?.title ?? "").join(" ");
      const rest = norm(`${d.to} ${d.acts} ${d.req} ${d.term} ${d.sub} ${branches}`);
      let score = 0;
      for (const w of ws) {
        if (title.includes(w)) score += 3;
        else if (rest.includes(w)) score += 1;
        else return null;
      }
      return { d, score };
    })
    .filter((x): x is { d: CatalogDoc; score: number } => x !== null);
  return scored.sort((a, b) => b.score - a.score).map((x) => x.d);
}

export function searchActs(q: string, lang: Lang = "ru"): Act[] {
  const acts = catalogFor(lang).ACTS;
  const ws = words(q);
  if (!ws.length) return acts;
  return acts.filter((a) => {
    const hay = norm(`${a.title} ${a.kind} ${a.req} ${a.status} ${a.use}`);
    return ws.every((w) => hay.includes(w));
  });
}

/** Категории, к которым относится акт: «1, 7, 9» → id разделов. */
export function actCategories(a: Act, lang: Lang = "ru"): Category[] {
  const cats = catalogFor(lang).CATEGORIES;
  if (/все/i.test(a.cats)) return cats;
  const nums = a.cats.match(/\d+/g)?.map(Number) ?? [];
  return cats.filter((c) => nums.includes(c.n));
}

/** Казахский перевод строк реестра: русская строка → казахская. */
const KK = kkData as Record<string, string>;
export const catT = (s: string, lang: Lang = "ru") => (lang === "kk" && s ? KK[s] ?? s : s);

interface CatalogView {
  CATEGORIES: Category[];
  DOCS: CatalogDoc[];
  BRANCHES: Branch[];
  ACTS: Act[];
  ACT_GROUPS: string[];
  getDoc: (id: string) => CatalogDoc | undefined;
}

const views: Partial<Record<Lang, CatalogView>> = {};

/** Каталог на нужном языке. id документов, разделов и отраслей одинаковы в обоих языках. */
export function catalogFor(lang: Lang = "ru"): CatalogView {
  const hit = views[lang];
  if (hit) return hit;
  const t = (s: string) => catT(s, lang);
  const docs = lang === "ru" ? DOCS : DOCS.map((d) => ({ ...d, title: t(d.title), sub: t(d.sub), to: t(d.to), acts: t(d.acts), req: t(d.req), term: t(d.term) }));
  const acts = lang === "ru" ? ACTS : ACTS.map((a) => ({ ...a, group: t(a.group), kind: t(a.kind), title: t(a.title), req: t(a.req), status: t(a.status), use: t(a.use) }));
  const v: CatalogView = {
    CATEGORIES: lang === "ru" ? CATEGORIES : CATEGORIES.map((c) => ({ ...c, title: t(c.title), intro: t(c.intro), subs: c.subs.map(t) })),
    DOCS: docs,
    BRANCHES: lang === "ru" ? BRANCHES : BRANCHES.map((b) => ({ ...b, title: t(b.title) })),
    ACTS: acts,
    ACT_GROUPS: [...new Set(acts.map((a) => a.group))],
    getDoc: (id) => docs.find((d) => d.id === id),
  };
  views[lang] = v;
  return v;
}
