import type { Lang } from "../i18n";
import { LEGAL_TEXTS } from "./texts";

export interface LegalPage {
  id: string;
  title: string;
  titleKk: string;
}

/** Опубликованные правовые страницы (ссылки в подвале). Оферта, согласие на ПД и правила ИИ — при запуске платных услуг и ИИ. */
export const LEGAL_PAGES: LegalPage[] = [
  { id: "terms", title: "Пользовательское соглашение", titleKk: "Пайдаланушы келісімі" },
  { id: "disclaimer", title: "Отказ от ответственности", titleKk: "Жауапкершіліктен бас тарту" },
  { id: "privacy", title: "Политика конфиденциальности", titleKk: "Құпиялылық саясаты" },
  { id: "storage", title: "Хранение данных в браузере", titleKk: "Деректерді браузерде сақтау" },
];

export const getLegal = (id: string) => LEGAL_PAGES.find((p) => p.id === id);

/** Реквизиты владельца, без которых документ не действует: пока хоть один в тексте — страница помечается «Проект». */
const OWNER_GAPS = /\[(Наименование\/ФИО владельца|БИН\/ИИН|Юридический адрес|Почтовый адрес|Телефон|e-mail для обращений|Дата редакции|ФИО ответственного за обработку ПД|Город|Иесінің атауы\/ТАӘ|БСН\/ЖСН|Заңды мекенжайы|Пошталық мекенжай|өтініштерге арналған e-mail|Редакция күні|ДД өңдеуге жауапты тұлғаның ТАӘ|Қала)\]/;

/** Документ ещё проект: владелец не заполнил реквизиты (PRIV-1 ревью v2). Заполнил — пометка уходит сама. */
export const isLegalDraft = (id: string) => OWNER_GAPS.test(LEGAL_TEXTS[id].ru) || OWNER_GAPS.test(LEGAL_TEXTS[id].kk);

export type LegalBlock =
  | { kind: "h"; text: string }
  | { kind: "p"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] };

/** Разбирает текст страницы: первая строка — заголовок, вторая — редакция, дальше блоки. */
export function legalDoc(id: string, lang: Lang): { title: string; edition: string; blocks: LegalBlock[] } {
  const lines = LEGAL_TEXTS[id][lang].split("\n");
  const blocks: LegalBlock[] = [];
  for (const l of lines.slice(2)) {
    const last = blocks[blocks.length - 1];
    if (l.startsWith("### ")) blocks.push({ kind: "h", text: l.slice(4) });
    else if (l.startsWith("- ")) {
      if (last?.kind === "ul") last.items.push(l.slice(2));
      else blocks.push({ kind: "ul", items: [l.slice(2)] });
    } else if (l.startsWith("|")) {
      const cells = l.slice(1, -1).split("|");
      if (last?.kind === "table") last.rows.push(cells);
      else blocks.push({ kind: "table", head: cells, rows: [] });
    } else if (l.trim()) blocks.push({ kind: "p", text: l });
  }
  return { title: lines[0], edition: lines[1], blocks };
}
