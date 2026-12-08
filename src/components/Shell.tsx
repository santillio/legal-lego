"use client";

import type { ReactNode } from "react";
import { CHECKED_AT, DOCS, ACTS, splitChecks } from "@/core/catalog";
import { GUIDES } from "@/core/guides";
import { AppLink } from "./link";
import { ThemeToggle } from "./ThemeToggle";

export function Shell({ active, children }: { active?: "docs" | "guides" | "laws"; children: ReactNode }) {
  return (
    <>
      <a href="#main" className="skip">К содержанию</a>
      <header className="site-head">
        <div className="wrap head-row">
          <AppLink to="/" className="logo">
            <span className="logo-mark" aria-hidden="true">LL</span>
            <span className="logo-text">
              <b>Legal Lego</b>
              <small>Конструктор документов в соответствии с законами Республики Казахстан</small>
            </span>
          </AppLink>
          <nav className="main-nav" aria-label="Разделы">
            <AppLink to="/" current={active === "docs"}>Документы <span className="count">{DOCS.length}</span></AppLink>
            <AppLink to="/guides" current={active === "guides"}>Гайды <span className="count">{GUIDES.length}</span></AppLink>
            <AppLink to="/laws" current={active === "laws"}>Нормативная база <span className="count">{ACTS.length}</span></AppLink>
          </nav>
          <ThemeToggle />
        </div>
      </header>
      <div id="main">{children}</div>
      <footer className="site-foot">
        <div className="wrap foot-row">
          <p>Актуальность норм и статусов актов проверена {CHECKED_AT}. Пометка <span className="chk-tag">проверить</span> значит, что номер статьи или срок ещё не сверены с официальной базой adilet.zan.kz: юрист сверяет их до отправки документа.</p>
          <p className="muted">Сервис готовит проект документа и не заменяет юридическую консультацию.</p>
        </div>
      </footer>
    </>
  );
}

/** Текст с пометками [проверить] в виде значков. */
export function Checked({ text }: { text: string }) {
  return <>{splitChecks(text).map((p, i) => (p.check ? <span key={i} className="chk-tag" title="Не сверено с adilet.zan.kz">{p.text}</span> : <span key={i}>{p.text}</span>))}</>;
}
