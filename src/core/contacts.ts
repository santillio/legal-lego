/**
 * Контакты владельца сервиса для связи с юристом. Единственное место, где они задаются.
 * Пока поле пустое, соответствующая иконка и кнопка не показываются. Не заполнять выдуманными данными.
 */
export const CONTACTS = {
  /** Номер WhatsApp в международном формате, только цифры: 77001234567. */
  whatsapp: "",
  /** Имя в Telegram без @. */
  telegram: "",
  /** Имя в Instagram без @. */
  instagram: "",
  /** Почта для обращений. */
  email: "",
};

export type Contacts = typeof CONTACTS;
export type Channel = keyof Contacts;

const digits = (s: string) => s.replace(/\D/g, "");
const handle = (s: string) => s.trim().replace(/^@/, "").replace(/^https?:\/\/[^/]+\//, "");

/** Ссылка на канал; text — заготовка сообщения (WhatsApp и почта подставляют её, Telegram и Instagram — нет). */
export function contactUrl(c: Contacts, ch: Channel, text?: string): string | null {
  const v = c[ch].trim();
  if (!v) return null;
  const q = text ? encodeURIComponent(text) : "";
  switch (ch) {
    case "whatsapp": return digits(v) ? `https://wa.me/${digits(v)}${q ? `?text=${q}` : ""}` : null;
    case "telegram": return `https://t.me/${handle(v)}`;
    case "instagram": return `https://instagram.com/${handle(v)}`;
    case "email": return `mailto:${v}${q ? `?subject=${q}` : ""}`;
  }
}

export const hasContacts = (c: Contacts = CONTACTS) => (Object.keys(c) as Channel[]).some((k) => contactUrl(c, k));
/** Кнопка «Спросить юриста» нужна, только если есть мессенджер или почта. */
export const canAsk = (c: Contacts = CONTACTS) => !!(contactUrl(c, "whatsapp") || contactUrl(c, "telegram") || contactUrl(c, "email"));
