"use client";

import { CONTACTS, canAsk, contactUrl, hasContacts, type Channel, type Contacts } from "@/core/contacts";
import { useLang } from "./lang";
import { AppLink } from "./link";

const ICON: Record<Channel, string> = {
  whatsapp: "M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Zm0 1.6a7.4 7.4 0 1 1-3.8 13.8l-.3-.2-2.7.7.7-2.6-.2-.3A7.4 7.4 0 0 1 12 4.6Zm-3 3.5c-.2 0-.5 0-.7.3-.2.3-.9.9-.9 2.2s1 2.6 1.1 2.8c.1.2 1.9 3 4.7 4.1 2.3.9 2.8.7 3.3.7.5-.1 1.6-.7 1.8-1.3.2-.6.2-1.2.2-1.3l-.4-.3-1.8-.9c-.3-.1-.4-.1-.6.1l-.8 1c-.2.2-.3.2-.6.1a6 6 0 0 1-3-2.6c-.2-.4.2-.4.6-1.2.1-.2 0-.3 0-.5l-.8-2c-.2-.5-.4-.4-.6-.4H9Z",
  telegram: "M20.7 4.3 2.9 11.2c-1.2.5-1.2 1.2-.2 1.5l4.6 1.4 1.8 5.4c.2.6.4.8.8.8.4 0 .6-.2.9-.5l2.2-2.1 4.6 3.4c.8.5 1.4.2 1.6-.8l3-14.1c.3-1.2-.5-1.8-1.5-1.4ZM8 13.7l9.6-6c.5-.3.9-.1.5.2l-7.9 7.2-.3 3.3L8 13.7Z",
  instagram: "M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3Zm0 1.7a2.8 2.8 0 0 0-2.8 2.8v9a2.8 2.8 0 0 0 2.8 2.8h9a2.8 2.8 0 0 0 2.8-2.8v-9a2.8 2.8 0 0 0-2.8-2.8h-9ZM12 7.6a4.4 4.4 0 1 1 0 8.8 4.4 4.4 0 0 1 0-8.8Zm0 1.7a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4Zm4.7-2.9a1 1 0 1 1 0 2.1 1 1 0 0 1 0-2.1Z",
  email: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm0 1.7v.3l8 5.2 8-5.2v-.3H4Zm16 2.3-7.5 4.9a1 1 0 0 1-1 0L4 9v8.3h16V9Z",
};
const NAME: Record<Channel, string> = { whatsapp: "WhatsApp", telegram: "Telegram", instagram: "Instagram", email: "E-mail" };
const ORDER: Channel[] = ["whatsapp", "telegram", "instagram", "email"];

const Icon = ({ ch }: { ch: Channel }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d={ICON[ch]} /></svg>
);

/** Иконки контактов в подвале. Пустые каналы не показываются; без контактов блока нет. */
export function FooterContacts({ c = CONTACTS }: { c?: Contacts }) {
  const { t } = useLang();
  if (!hasContacts(c)) return null;
  return (
    <nav className="foot-contacts" aria-label={t("Связаться с юристом")}>
      <span>{t("Связаться с юристом")}</span>
      {ORDER.map((ch) => {
        const url = contactUrl(c, ch);
        return url && (
          <a key={ch} href={url} target={ch === "email" ? undefined : "_blank"} rel="noopener noreferrer" title={NAME[ch]} aria-label={NAME[ch]}>
            <Icon ch={ch} />
          </a>
        );
      })}
    </nav>
  );
}

/** «Спросить юриста» по документу или гайду: WhatsApp с вписанным названием, Telegram, почта. */
export function AskLawyer({ topic, guide = false, c = CONTACTS }: { topic: string; guide?: boolean; c?: Contacts }) {
  const { t } = useLang();
  if (!canAsk(c)) return null;
  const text = guide ? t("Здравствуйте! Вопрос по теме «{d}»: ", { d: topic }) : t("Здравствуйте! Вопрос по документу «{d}»: ", { d: topic });
  const wa = contactUrl(c, "whatsapp", text);
  const tg = contactUrl(c, "telegram");
  const mail = contactUrl(c, "email", guide ? t("Вопрос по теме «{d}»", { d: topic }) : t("Вопрос по документу «{d}»", { d: topic }));
  const messenger = !!(wa || tg);
  return (
    <aside className="ask-lawyer" aria-label={t("Спросить юриста")}>
      <div className="ask-row">
        <strong>{guide ? t("Нужна помощь юриста в этой ситуации?") : t("Нужна помощь юриста с этим документом?")}</strong>
        <div className="ask-btns">
          {wa && <a className="ask-btn ask-wa" href={wa} target="_blank" rel="noopener noreferrer"><Icon ch="whatsapp" />{t("Спросить юриста в WhatsApp")}</a>}
          {tg && <a className="ask-btn" href={tg} target="_blank" rel="noopener noreferrer"><Icon ch="telegram" />Telegram</a>}
          {mail && <a className="ask-btn" href={mail}><Icon ch="email" />{t("Почта")}</a>}
        </div>
      </div>
      {messenger && (
        <p className="ask-note">
          {t("WhatsApp и Telegram хранят переписку на серверах за пределами Казахстана. Написав туда, вы соглашаетесь на трансграничную передачу своих данных. Не отправляйте в чат ИИН, номера документов и сканы, если они не нужны для вопроса.")}{" "}
          {mail && t("Если не хотите пользоваться мессенджером, напишите на почту.")}{" "}
          <AppLink to="/legal/privacy">{t("Политика конфиденциальности")}</AppLink>
        </p>
      )}
    </aside>
  );
}
