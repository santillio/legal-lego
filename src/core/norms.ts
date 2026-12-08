/**
 * Реестр норм, на которые ссылаются шаблоны.
 * status:
 *  - verified   — текст и статус акта сверены (дата и источник в verifiedAt/source);
 *  - unverified — номер статьи или формулировка не сверены, юрист обязан проверить до выдачи.
 * Источник истины — реестр НПА проекта (Claude Doc «Реестр документов и НПА РК»).
 */

export type NormStatus = "verified" | "unverified";

export interface Norm {
  id: string;
  act: string;
  article?: string;
  summary: string;
  status: NormStatus;
  verifiedAt?: string;
  source?: string;
}

export const NORMS = {
  gk272: { id: "gk272", act: "Гражданский кодекс РК", article: "ст. 272", summary: "Обязательство исполняется надлежащим образом и в срок", status: "unverified" },
  gk353: { id: "gk353", act: "Гражданский кодекс РК", article: "ст. 353", summary: "Ответственность за неисполнение денежного обязательства", status: "unverified" },
  gk293: { id: "gk293", act: "Гражданский кодекс РК", article: "ст. 293", summary: "Неустойка", status: "unverified" },
  gk178: { id: "gk178", act: "Гражданский кодекс РК", article: "ст. 178", summary: "Общий срок исковой давности — 3 года", status: "unverified" },
  gk167: { id: "gk167", act: "Гражданский кодекс РК", article: "ст. 167", summary: "Доверенность и её форма", status: "unverified" },
  gk170: { id: "gk170", act: "Гражданский кодекс РК", article: "ст. 170", summary: "Срок доверенности — не более 3 лет; без указания срока — 1 год", status: "unverified" },
  appk63: { id: "appk63", act: "АППК РК", article: "ст. 63–64", summary: "Форма и содержание обращения", status: "unverified" },
  appk76: { id: "appk76", act: "АППК РК", article: "ст. 76", summary: "Срок рассмотрения обращения — 15 рабочих дней со дня регистрации", status: "verified", verifiedAt: "2026-12-08", source: "adilet.zan.kz (через вторичные базы)" },
  appk91: { id: "appk91", act: "АППК РК", article: "ст. 91–92", summary: "Порядок и срок подачи жалобы", status: "unverified" },
  notary31: { id: "notary31", act: "Приказ Министра юстиции РК от 31.01.2012 № 31", summary: "Правила совершения нотариальных действий нотариусами (ред. от 09.02.2026 № 142)", status: "verified", verifiedAt: "2026-12-08", source: "zakon.uchet.kz V1200007447" },
} as const satisfies Record<string, Norm>;

export type NormId = keyof typeof NORMS;

export function normLabel(n: Norm): string {
  return n.article ? `${n.act}, ${n.article}` : n.act;
}
