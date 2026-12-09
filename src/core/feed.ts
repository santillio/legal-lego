/**
 * Лента новостей на главной. Данные собирает Adilet Watcher (scripts/adilet-watcher/news.mjs)
 * в ветку adilet-watcher-state/feed.json; в сборку вшит снимок watcher/feed.json, чтобы лента
 * открывалась и без сети. Новости сервиса — watcher/service-news.json.
 */
import snapshot from "../../watcher/feed.json";
import service from "../../watcher/service-news.json";
import { NORMS, normKk, type Norm, type NormId } from "./norms";
import type { Lang } from "./i18n";

export const FEED_URL = "https://raw.githubusercontent.com/santillio/legal-lego/adilet-watcher-state/feed.json";

export type Kind = "check" | "fix" | "revision" | "lost" | "draft" | "bill" | "act" | "press" | "service";
export interface FeedItem {
  id: string;
  kind: Kind;
  /** День по Астане, ГГГГ-ММ-ДД. */
  date: string;
  time?: string;
  src?: string;
  title?: string;
  titleKk?: string;
  note?: string;
  noteKk?: string;
  url?: string;
  docs: string[];
  branches: string[];
  // по видам
  norms?: string[];
  notes?: string[];
  act?: string;
  name?: string;
  type?: string;
  org?: string;
  until?: string;
  status?: string;
  statusKk?: string;
  rev?: string;
  adopted?: string;
}
export interface Feed { updatedAt?: string; items: FeedItem[] }

/** Рубрики: вкладки над лентой. */
export const RUBRICS: { id: string; title: string; kinds: Kind[] }[] = [
  { id: "law", title: "Поправки", kinds: ["check", "fix", "revision", "lost"] },
  { id: "draft", title: "Проекты актов", kinds: ["draft"] },
  { id: "bill", title: "Законопроекты", kinds: ["bill"] },
  { id: "act", title: "Новые акты", kinds: ["act"] },
  { id: "press", title: "Пресса", kinds: ["press"] },
  { id: "service", title: "В сервисе", kinds: ["service"] },
];

/** Подпись рубрики у записи и её цвет (класс). */
export const LABEL: Record<Kind, [string, string]> = {
  check: ["Проверить", "nf-r-check"],
  fix: ["Поправка внесена", "nf-r-fix"],
  revision: ["Новая редакция", "nf-r-blue"],
  lost: ["Утратил силу", "nf-r-check"],
  draft: ["Проект акта", "nf-r-blue"],
  bill: ["Законопроект", "nf-r-blue"],
  act: ["Новый акт", ""],
  press: ["Пресса", "nf-r-mute"],
  service: ["В сервисе", "nf-r-fix"],
};

/** Снимок из сборки + свежая лента из сети: одна запись на id, свежая важнее. */
export function mergeFeeds(...feeds: (Feed | null | undefined)[]): Feed {
  const by = new Map<string, FeedItem>();
  let updatedAt: string | undefined;
  for (const f of feeds) {
    if (!f?.items) continue;
    if (f.updatedAt && (!updatedAt || f.updatedAt > updatedAt)) updatedAt = f.updatedAt;
    // fix — замена кавычек и ё/е без смысла: внутренняя кухня робота, в сводке не показываем.
    for (const x of f.items) if (x?.id && x.kind && x.kind !== "fix" && /^\d{4}-\d{2}-\d{2}$/.test(x.date || "")) by.set(x.id, { ...x, docs: x.docs || [], branches: x.branches || [] });
  }
  // Внутри дня: сначала то, что касается норм и шаблонов, потом проекты и акты, пресса — в конце; дальше по времени.
  const items = [...by.values()].sort((a, b) => b.date.localeCompare(a.date) || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || Number(b.docs.length > 0) - Number(a.docs.length > 0) || (b.time || "").localeCompare(a.time || ""));
  return { updatedAt, items };
}
const KIND_ORDER: Kind[] = ["check", "lost", "fix", "revision", "service", "bill", "draft", "act", "press"];

export const bundledFeed = (): Feed => mergeFeeds(snapshot as Feed, service as Feed);

/** Статьи из списка норм: «ст. 299 и 370» / «299 және 370-баптар». */
function articles(ids: string[], lang: Lang): string {
  const nos = ids.map((id) => (/ст\.\s*(\d+(?:-\d+)*)/.exec((NORMS[id as NormId] as Norm | undefined)?.article ?? "") ?? [])[1]).filter(Boolean) as string[];
  const uniq = [...new Set(nos)];
  if (!uniq.length) return "";
  const list = uniq.length > 1 ? `${uniq.slice(0, -1).join(", ")} ${lang === "kk" ? "және" : "и"} ${uniq[uniq.length - 1]}` : uniq[0];
  return lang === "kk" ? `${list}-${uniq.length > 1 ? "баптар" : "бап"}` : `${uniq.length > 1 ? "статьи" : "статья"} ${list}`;
}
const actOf = (id: string, lang: Lang) => (lang === "kk" ? normKk(id as NormId).act : undefined) ?? NORMS[id as NormId]?.act ?? "";

/** Заголовок записи на нужном языке. Для событий робота собирается из реестра норм. */
export function titleOf(x: FeedItem, lang: Lang): { text: string; lang: Lang } {
  if ((x.kind === "fix" || x.kind === "check") && x.norms?.length && NORMS[x.norms[0] as NormId]) {
    const head = `${actOf(x.norms[0], lang)}, ${articles(x.norms, lang)}`;
    const tail = x.kind === "fix"
      ? (lang === "kk" ? "дәйексөздер нақтыланды" : x.norms.length > 1 ? "цитаты уточнены" : "цитата уточнена")
      : x.norms.length > 1 ? (lang === "kk" ? "нормалар өзгерді" : "нормы изменились") : (lang === "kk" ? "норма өзгерді" : "норма изменилась");
    return { text: `${head}: ${tail}`, lang };
  }
  if (lang === "kk") return x.titleKk ? { text: x.titleKk, lang: "kk" } : { text: x.title || "", lang: "ru" };
  return x.title ? { text: x.title, lang: "ru" } : { text: x.titleKk || "", lang: "kk" };
}

/** Дата «9 декабря» / «9 желтоқсан» и день недели. */
const MONTHS_RU = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const MONTHS_KK = ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"];
const DAYS_RU = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];
const DAYS_KK = ["жексенбі", "дүйсенбі", "сейсенбі", "сәрсенбі", "бейсенбі", "жұма", "сенбі"];
export function dayParts(iso: string, lang: Lang): { day: string; weekday: string; year: string } {
  const [y, m, d] = iso.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { day: `${d} ${(lang === "kk" ? MONTHS_KK : MONTHS_RU)[m - 1]}`, weekday: (lang === "kk" ? DAYS_KK : DAYS_RU)[wd], year: String(y) };
}
export const dotDate = (iso?: string) => (iso ? iso.slice(0, 10).split("-").reverse().join(".") : "");

/** Сейчас по Астане: день и время. */
export function astanaNow(iso = new Date().toISOString()): { day: string; time: string } {
  const s = new Date(new Date(iso).getTime() + 5 * 3600e3).toISOString();
  return { day: s.slice(0, 10), time: s.slice(11, 16) };
}
