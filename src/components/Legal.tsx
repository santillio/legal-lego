"use client";

import { useEffect, useState, type ReactNode } from "react";
import { getLegal, isLegalDraft, legalDoc, LEGAL_PAGES } from "@/core/legal";
import { AppLink } from "./link";
import { useLang } from "./lang";

/** Квадратные скобки: [проверить …] — пометка сверки, остальное — реквизит, который заполняет владелец. */
function Rich({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]/g;
  let last = 0;
  for (let m; (m = re.exec(text)); ) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const check = /проверить|тексеру|уточнить|нақтылау/i.test(m[1]);
    out.push(<span key={m.index} className={check ? "chk-tag" : "placeholder"}>{check ? m[1] : `[${m[1]}]`}</span>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

function WipeAll() {
  const { t } = useLang();
  const [done, setDone] = useState(false);
  const wipe = () => {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith("lc-kz:")).forEach((k) => localStorage.removeItem(k));
    } catch {}
    setDone(true);
  };
  return (
    <p className="wipe">
      <button type="button" onClick={wipe} disabled={done}>{t("Удалить все мои данные")}</button>
      <span role="status" className="muted">{done ? t("Черновики и настройки удалены из этого браузера.") : ""}</span>
    </p>
  );
}

export function LegalView({ id }: { id: string }) {
  const { lang, t } = useLang();
  const page = getLegal(id)!;
  const doc = legalDoc(id, lang);
  return (
    <main className="wrap page legal-page">
      <nav className="crumbs" aria-label={t("Путь")}>
        <AppLink to="/documents">{t("Документы")}</AppLink>
        <span aria-hidden="true">/</span>
        <span>{lang === "kk" ? page.titleKk : page.title}</span>
      </nav>
      <article className="legal">
        {isLegalDraft(id) && (
          <div className="legal-draft" role="note">
            <p><strong>{t("Проект документа, пока не действует.")}</strong> {t("Реквизиты владельца сервиса ещё не указаны: места в квадратных скобках заполняются до запуска. Как сервис работает сейчас:")}</p>
            <ul>
              <li>{t("пользоваться можно бесплатно, платных услуг и ИИ-функций нет;")}</li>
              <li>{t("то, что вы вводите в анкету, остаётся в вашем браузере и нам не передаётся;")}</li>
              <li>{t("канала для обращений пока нет: о нём будет сказано здесь, когда он заработает.")}</li>
            </ul>
          </div>
        )}
        <h1>{doc.title}</h1>
        <p className="muted"><Rich text={doc.edition} /></p>
        {doc.blocks.map((b, i) =>
          b.kind === "h" ? <h2 key={i}>{b.text}</h2>
          : b.kind === "p" ? <p key={i}><Rich text={b.text} /></p>
          : b.kind === "ul" ? <ul key={i}>{b.items.map((x, j) => <li key={j}><Rich text={x} /></li>)}</ul>
          : (
            <div key={i} className="table-wrap">
              <table>
                <thead><tr>{b.head.map((h, j) => <th key={j}>{h}</th>)}</tr></thead>
                <tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}><Rich text={c} /></td>)}</tr>)}</tbody>
              </table>
            </div>
          ),
        )}
        {id === "storage" && <WipeAll />}
      </article>
      <nav className="legal-nav" aria-label={t("Правовая информация")}>
        {LEGAL_PAGES.filter((p) => p.id !== id).map((p) => <AppLink key={p.id} to={`/legal/${p.id}`}>{lang === "kk" ? p.titleKk : p.title}{isLegalDraft(p.id) ? ` (${t("проект")})` : ""}</AppLink>)}
      </nav>
    </main>
  );
}

const NOTICE_KEY = "lc-kz:notice";

/** Плашка при первом открытии: хранение данных в браузере и акцепт соглашения. */
export function FirstVisitNotice() {
  const { lang, t } = useLang();
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { setShow(localStorage.getItem(NOTICE_KEY) !== "1"); } catch {}
  }, []);
  if (!show) return null;
  const close = () => {
    setShow(false);
    try { localStorage.setItem(NOTICE_KEY, "1"); } catch {}
  };
  return (
    <div className="notice" role="region" aria-label={t("Уведомление")}>
      <p>
        {t("Черновики сохраняются только в вашем браузере, на этом устройстве. Мы их не видим и не получаем. Рекламных и аналитических cookie нет.")}{" "}
        <AppLink to="/legal/storage">{t("Подробнее")}</AppLink>.{" "}
        {isLegalDraft("terms")
          ? <><AppLink to="/legal/terms">{t("Пользовательское соглашение")}</AppLink> {t("пока в стадии проекта.")}</>
          // По-казахски глагол в конце, а «келісімін» — в винительном падеже.
          : lang === "kk"
            ? <>{t("Пользуясь сервисом, вы принимаете")} <AppLink to="/legal/terms">Пайдаланушы келісімін</AppLink> қабылдайсыз.</>
            : <>{t("Пользуясь сервисом, вы принимаете")} <AppLink to="/legal/terms">{t("Пользовательское соглашение")}</AppLink>.</>}{" "}
        {t("Документы требуют проверки юристом.")}
      </p>
      <button type="button" onClick={close}>{t("Понятно")}</button>
    </div>
  );
}

/** Короткий отказ от ответственности под документом. */
export function DisclaimerNote() {
  const { t } = useLang();
  return (
    <p className="disclaimer-note">
      {t("Документ сформирован по шаблону и не является юридической консультацией. Места с пометкой «проверить» не сверены с официальным текстом закона. Перед подписанием и отправкой проверьте документ сами или у юриста.")}{" "}
      <AppLink to="/legal/disclaimer">{t("Подробнее")}</AppLink>
    </p>
  );
}
