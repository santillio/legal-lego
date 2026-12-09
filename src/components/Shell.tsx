"use client";

import type { ReactNode } from "react";
import { ErrorBoundary } from "./ErrorBoundary";
import { CHECKED_AT, ACTS, splitChecks } from "@/core/catalog";
import { LEGAL_PAGES } from "@/core/legal";
import { useLang } from "./lang";
import { FirstVisitNotice } from "./Legal";
import { FooterContacts } from "./Contacts";
import { GUIDES } from "@/core/guides";
import { AppLink } from "./link";
import { ThemeToggle } from "./ThemeToggle";
import { Watcher } from "./Watcher";

function LangSwitch() {
  const { lang, setLang, t } = useLang();
  return (
    <div className="lang-switch" role="group" aria-label={t("Язык")}>
      <button type="button" aria-pressed={lang === "ru"} onClick={() => setLang("ru")} lang="ru">RU</button>
      <button type="button" aria-pressed={lang === "kk"} onClick={() => setLang("kk")} lang="kk">ҚАЗ</button>
    </div>
  );
}

export function Shell({ active, children }: { active?: "news" | "docs" | "guides" | "laws"; children: ReactNode }) {
  const { lang, t } = useLang();
  return (
    <>
      <a href="#main" className="skip">{t("К содержанию")}</a>
      <header className="site-head">
        <div className="wrap head-row">
          <AppLink to="/" className="logo">
            <span className="logo-mark" aria-hidden="true">LL</span>
            <span className="logo-text">
              <b>Legal Lego</b>
              <small>{t("Конструктор документов в соответствии с законами Республики Казахстан")}</small>
            </span>
          </AppLink>
          <nav className="main-nav" aria-label={t("Разделы")}>
            <AppLink to="/" current={active === "news"}>{t("Новости")}</AppLink>
            <AppLink to="/documents" current={active === "docs"}>{t("Документы")}</AppLink>
            <AppLink to="/guides" current={active === "guides"}>{t("Гайды")} <span className="count">{GUIDES.length}</span></AppLink>
            <AppLink to="/laws" current={active === "laws"}>{t("Нормативная база")} <span className="count">{ACTS.length}</span></AppLink>
          </nav>
          <LangSwitch />
          <ThemeToggle />
        </div>
      </header>
      <div id="main"><ErrorBoundary>{children}</ErrorBoundary></div>
      <FirstVisitNotice />
      <Watcher />
      <footer className="site-foot">
        <div className="wrap foot-row">
          <p>{t("Актуальность норм и статусов актов проверена {d}.", { d: CHECKED_AT })} {t("Пометка")} <span className="chk-tag">{t("проверить")}</span> {t("значит, что номер статьи или срок ещё не сверены с официальной базой adilet.zan.kz: юрист сверяет их до отправки документа.")}</p>
          {lang === "kk" && <p className="muted">{t("Казахский перевод интерфейса, документов и норм сделан автоматически и требует вычитки юристом-носителем языка. Официальные тексты норм — на adilet.zan.kz.")}</p>}
          <p className="muted">{t("Сервис готовит проект документа и не заменяет юридическую консультацию.")}</p>
          <FooterContacts />
          <nav className="foot-links" aria-label={t("Правовая информация")}>
            {LEGAL_PAGES.map((p) => <AppLink key={p.id} to={`/legal/${p.id}`}>{lang === "kk" ? p.titleKk : p.title}</AppLink>)}
            <AppLink to="/watcher">{t("Об Adilet Watcher")}</AppLink>
            <span>© {new Date().getFullYear()} Legal Lego</span>
          </nav>
        </div>
      </footer>
    </>
  );
}

/** Текст с пометками [проверить] в виде значков. */
export function Checked({ text }: { text: string }) {
  const { t } = useLang();
  return <>{splitChecks(text).map((p, i) => (p.check ? <span key={i} className="chk-tag" title={t("Не сверено с adilet.zan.kz")}>{p.text}</span> : <span key={i}>{p.text}</span>))}</>;
}
