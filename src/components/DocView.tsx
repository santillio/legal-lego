"use client";

import { CATEGORIES, DOCS, docVerified, type CatalogDoc } from "@/core/catalog";
import { guidesForDoc } from "@/core/guides";
import { templateFor } from "@/core/templates";
import { Builder } from "./Builder";
import { AppLink } from "./link";
import { Checked } from "./Shell";

function Facts({ d }: { d: CatalogDoc }) {
  const rows: [string, string][] = [
    [d.cat === "poa" ? "Форма" : d.cat === "contracts" ? "Стороны" : "Адресат", d.to],
    ["Нормы", d.acts],
    [d.cat === "contracts" ? "Существенные условия и форма" : "Обязательные реквизиты", d.req],
    [d.cat === "contracts" ? "Особые сроки и требования" : "Сроки", d.term],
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
  const d = DOCS.find((x) => x.id === id)!;
  const cat = CATEGORIES.find((c) => c.id === d.cat)!;
  const ok = docVerified(d);
  const tpl = templateFor(d);
  const guides = guidesForDoc(d.id);
  const siblings = DOCS.filter((x) => x.cat === d.cat && x.sub === d.sub && x.id !== d.id);
  const i = DOCS.indexOf(d);
  const prev = DOCS[i - 1];
  const next = DOCS[i + 1];

  return (
    <main className="wrap page doc-page">
      <nav className="crumbs" aria-label="Путь">
        <AppLink to="/">Документы</AppLink>
        <span aria-hidden="true">/</span>
        <span>{cat.title}</span>
        <span aria-hidden="true">/</span>
        <span>{d.sub}</span>
      </nav>

      <header className="doc-head">
        <h1>{d.title}</h1>
        <div className="doc-badges">
          {!tpl && <span className="badge">Справка</span>}
          <span className={`badge ${ok ? "badge-ok" : "badge-check"}`} title="Статус актов по реестру НПА">{ok ? "Акты сверены" : "Есть акты для сверки"}</span>
          {tpl && <span className="badge badge-check" title="Номера статей и цитаты в тексте набраны по памяти">Цитаты: сверить</span>}
        </div>
      </header>

      {guides.length > 0 && (
        <p className="doc-guides">
          <span className="lbl">Пошагово</span>
          {guides.map((g) => <AppLink key={g.id} to={`/g/${g.id}`}>{g.title}</AppLink>)}
        </p>
      )}

      {tpl ? (
        <>
          <details className="facts-box">
            <summary>Требования к документу по реестру</summary>
            <Facts d={d} />
          </details>
          <Builder key={tpl} templateId={tpl} />
        </>
      ) : (
        <div className="doc-layout">
          <section className="panel">
            <h2>Требования к документу</h2>
            <Facts d={d} />
            {cat.intro && (
              <div className="common">
                <h3>Общее для раздела «{cat.title}»</h3>
                <p><Checked text={cat.intro} /></p>
              </div>
            )}
          </section>
          <aside className="panel panel-note">
            <h2>Конструктор готовится</h2>
            <p>Анкета и автоматическая сборка текста для этого документа ещё в работе. Пока здесь требования из реестра: адресат, нормы, реквизиты и сроки.</p>
            {siblings.length > 0 && (
              <>
                <h3>Ещё в подразделе «{d.sub}»</h3>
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

      <nav className="pager" aria-label="Соседние документы">
        {prev ? <AppLink to={`/d/${prev.id}`} className="pager-prev"><small>← Предыдущий</small>{prev.title}</AppLink> : <span />}
        {next ? <AppLink to={`/d/${next.id}`} className="pager-next"><small>Следующий →</small>{next.title}</AppLink> : <span />}
      </nav>
    </main>
  );
}
