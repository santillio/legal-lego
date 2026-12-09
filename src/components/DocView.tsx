"use client";

import { useState } from "react";
import { catalogFor, docVerified, type CatalogDoc } from "@/core/catalog";
import { guidesForDoc } from "@/core/guides";
import { templateFor } from "@/core/templates";
import { Builder } from "./Builder";
import { AskLawyer } from "./Contacts";
import { AppLink } from "./link";
import { Checked } from "./Shell";
import { DisclaimerNote } from "./Legal";
import { ErrorBoundary } from "./ErrorBoundary";
import { useLang } from "./lang";

function Facts({ d }: { d: CatalogDoc }) {
  const { t } = useLang();
  const rows: [string, string][] = [
    [d.cat === "poa" ? t("Форма") : d.cat === "contracts" ? t("Стороны") : t("Адресат"), d.to],
    [t("Нормы"), d.acts],
    [d.cat === "contracts" ? t("Существенные условия и форма") : t("Обязательные реквизиты"), d.req],
    [d.cat === "contracts" ? t("Особые сроки и требования") : t("Сроки"), d.term],
  ];
  return (
    <dl className="facts">
      {rows.filter(([, v]) => v && v !== "—").map(([k, v]) => (
        <div key={k}><dt>{k}</dt><dd><Checked text={v} /></dd></div>
      ))}
    </dl>
  );
}

export function DocView({ id }: { id: string }) {
  const { lang, t } = useLang();
  const { CATEGORIES, DOCS } = catalogFor(lang);
  const d = DOCS.find((x) => x.id === id)!;
  const cat = CATEGORIES.find((c) => c.id === d.cat)!;
  const ok = docVerified(d);
  const tpl = templateFor(d);
  const guides = guidesForDoc(d.id, lang);
  // Сколько норм собранного документа не сверено (статья или цитата). null — конструктор ещё не посчитал.
  const [toCheck, setToCheck] = useState<number | null>(null);
  const siblings = DOCS.filter((x) => x.cat === d.cat && x.sub === d.sub && x.id !== d.id);
  const i = DOCS.indexOf(d);
  const prev = DOCS[i - 1];
  const next = DOCS[i + 1];

  return (
    <main className="wrap page doc-page">
      <nav className="crumbs" aria-label={t("Путь")}>
        <AppLink to="/documents">{t("Документы")}</AppLink>
        <span aria-hidden="true">/</span>
        <span>{cat.title}</span>
        <span aria-hidden="true">/</span>
        <span>{d.sub}</span>
      </nav>

      <header className="doc-head">
        <h1>{d.title}</h1>
        <div className="doc-badges">
          {!tpl && <span className="badge">{t("Справка")}</span>}
          <span className={`badge ${ok ? "badge-ok" : "badge-check"}`} title={t("Статус актов по реестру НПА")}>{ok ? t("Акты сверены") : t("Есть акты для сверки")}</span>
          {tpl && (lang === "kk" ? (
            <span className="badge badge-check" title={t("Цитаты на казахском — перевод, не официальный текст")}>{t("Цитаты: сверить")}</span>
          ) : toCheck === null ? null : toCheck === 0 ? (
            <span className="badge badge-ok" title={t("Номера статей и цитаты сверены с действующими редакциями 08.12.2026")}>{t("Цитаты сверены")}</span>
          ) : (
            <span className="badge badge-check" title={t("Номер статьи или цитата не сверены с официальным текстом: в документе они помечены «проверить»")}>{t("Есть нормы для проверки ({n})", { n: String(toCheck) })}</span>
          ))}
        </div>
      </header>

      {guides.length > 0 && (
        <p className="doc-guides">
          <span className="lbl">{t("Пошагово")}</span>
          {guides.map((g) => <AppLink key={g.id} to={`/g/${g.id}`}>{g.title}</AppLink>)}
        </p>
      )}

      <AskLawyer topic={d.title} />

      {tpl ? (
        <>
          <details className="facts-box">
            <summary>{t("Требования к документу по реестру")}</summary>
            <Facts d={d} />
          </details>
          <ErrorBoundary key={tpl} storageKeys={[`lc-kz:draft2:${tpl}`]}>
            <Builder templateId={tpl} onCheck={setToCheck} />
          </ErrorBoundary>
          <DisclaimerNote />
        </>
      ) : (
        <div className="doc-layout">
          <section className="panel">
            <h2>{t("Требования к документу")}</h2>
            <Facts d={d} />
            {cat.intro && (
              <div className="common">
                <h3>{t("Общее для раздела «{s}»", { s: cat.title })}</h3>
                <p><Checked text={cat.intro} /></p>
              </div>
            )}
          </section>
          <aside className="panel panel-note">
            <h2>{t("Конструктор готовится")}</h2>
            <p>{t("Анкета и автоматическая сборка текста для этого документа ещё в работе. Пока здесь требования из реестра: адресат, нормы, реквизиты и сроки.")}</p>
            {siblings.length > 0 && (
              <>
                <h3>{t("Ещё в подразделе «{s}»", { s: d.sub })}</h3>
                <ul className="mini-list">
                  {siblings.map((s) => (
                    <li key={s.id}><AppLink to={`/d/${s.id}`}>{s.title}</AppLink></li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        </div>
      )}

      <nav className="pager" aria-label={t("Соседние документы")}>
        {prev ? <AppLink to={`/d/${prev.id}`} className="pager-prev"><small>← {t("Предыдущий")}</small>{prev.title}</AppLink> : <span />}
        {next ? <AppLink to={`/d/${next.id}`} className="pager-next"><small>{t("Следующий")} →</small>{next.title}</AppLink> : <span />}
      </nav>
    </main>
  );
}
