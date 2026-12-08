"use client";

import { useEffect, useMemo, useState } from "react";
import { BRANCHES, CHECKED_AT, CATEGORIES, DOCS, ACTS, docVerified, searchDocs, type CatalogDoc } from "@/core/catalog";
import { templateFor } from "@/core/templates";
import { AppLink } from "./link";
import { PaperStack } from "./PaperStack";
import { Checked } from "./Shell";

type Filter = "all" | "verified";
type View = "branch" | "type";

function DocRow({ d, showCat }: { d: CatalogDoc; showCat?: boolean }) {
  const cat = CATEGORIES.find((c) => c.id === d.cat)!;
  const ok = docVerified(d);
  return (
    <li>
      <AppLink to={`/d/${d.id}`} className="doc-row">
        <span className="doc-main">
          <span className="doc-title">{d.title}</span>
          <span className="doc-meta">
            {showCat && <span className="doc-cat">{cat.title} · {d.sub}</span>}
            {d.to && <span><span className="lbl">{d.cat === "poa" ? "Форма" : "Кому"}</span> {d.to}</span>}
          </span>
        </span>
        <span className="doc-acts"><Checked text={d.acts} /></span>
        <span className="doc-badges">
          {!templateFor(d) && <span className="badge">Справка</span>}
          <span className={`badge ${ok ? "badge-ok" : "badge-check"}`} title={ok ? "Акты сверены по реестру; цитаты в тексте сверить" : "Есть акты для сверки"}>{ok ? "Сверено" : "Сверить"}</span>
        </span>
      </AppLink>
    </li>
  );
}

export function Catalog() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<View>("branch");
  const groups = view === "branch" ? BRANCHES.map((b, i) => ({ id: b.id, n: i + 1, title: b.title, intro: "", subs: [] as string[] })) : CATEGORIES;
  const inGroup = (d: CatalogDoc, g: string) => (view === "branch" ? d.branches.includes(g) : d.cat === g);
  const [active, setActive] = useState(groups[0].id);

  const filtered = useMemo(() => {
    const base = filter === "verified" ? DOCS.filter(docVerified) : DOCS;
    return searchDocs(q, base);
  }, [q, filter]);

  // Если фильтр скрыл подсвеченный раздел, подсвечиваем первый непустой.
  useEffect(() => {
    if (!filtered.some((d) => inGroup(d, active))) {
      const first = groups.find((g) => filtered.some((d) => inGroup(d, g.id)));
      if (first) setActive(first.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, view]);

  const verified = DOCS.filter(docVerified).length;

  // Подсветка раздела в боковой навигации при прокрутке.
  useEffect(() => {
    if (q) return;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setActive(vis.target.id.slice(`${view}-`.length));
      },
      { rootMargin: "-80px 0px -60% 0px" },
    );
    groups.forEach((c) => {
      const el = document.getElementById(`${view}-${c.id}`);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, filter, view]);

  const go = (id: string) => {
    setQ("");
    requestAnimationFrame(() => document.getElementById(`${view}-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <main className="page">
      <section className="band">
        <div className="wrap band-row">
          <div className="band-text">
            <h1>Конструктор юридических документов</h1>
            <p className="lead">Претензии, иски, жалобы, договоры, доверенности: {DOCS.length} шаблонов с анкетой, ссылками на нормы и выгрузкой в Word. Всё работает в браузере, данные никуда не уходят.</p>
            <div className="search-bar" role="search">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Например: алименты, АППК, судебный исполнитель" aria-label="Поиск по документам" />
            </div>
            <p className="band-note">Нормы и статусы {ACTS.length} актов проверены {CHECKED_AT}.</p>
          </div>
          <PaperStack />
        </div>
      </section>

      <div className="wrap">
      <div className="chips" role="group" aria-label="Фильтр">
        <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Все документы <span>{DOCS.length}</span></button>
        <button type="button" aria-pressed={filter === "verified"} onClick={() => setFilter("verified")}>Только со сверенными актами <span>{verified}</span></button>
      </div>

      <div className="catalog-grid">
        <aside className="cat-nav" aria-label="Разделы каталога">
          <div className="view-switch" role="group" aria-label="Разрез каталога">
            <button type="button" aria-pressed={view === "branch"} onClick={() => { setView("branch"); setActive(BRANCHES[0].id); }}>Отрасли права</button>
            <button type="button" aria-pressed={view === "type"} onClick={() => { setView("type"); setActive(CATEGORIES[0].id); }}>Виды документов</button>
          </div>
          <ul>
            {groups.map((c) => {
              const n = filtered.filter((d) => inGroup(d, c.id)).length;
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => go(c.id)} aria-current={!q && active === c.id ? "true" : undefined} disabled={n === 0}>
                    <span className="num">{c.n}</span>
                    <span className="t">{c.title}</span>
                    <span className="count">{n}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <AppLink to="/laws" className="aside-link">Нормативная база → </AppLink>
        </aside>

        <div className="cat-content">
          {q ? (
            <section aria-live="polite">
              <h2 className="results-h">Найдено: {filtered.length}</h2>
              {filtered.length ? (
                <ul className="doc-list">{filtered.map((d) => <DocRow key={d.id} d={d} showCat />)}</ul>
              ) : (
                <p className="empty">Ничего не нашлось. Попробуйте другое слово: название документа, адресата или кодекс.</p>
              )}
            </section>
          ) : (
            groups.map((c) => {
              const docs = filtered.filter((d) => inGroup(d, c.id));
              if (!docs.length) return null;
              if (view === "branch")
                return (
                  <section key={c.id} id={`${view}-${c.id}`} className="cat-section">
                    <header className="cat-head">
                      <span className="cat-num">{String(c.n).padStart(2, "0")}</span>
                      <div><h2>{c.title} <span className="count">{docs.length}</span></h2></div>
                    </header>
                    {CATEGORIES.map((t) => {
                      const list = docs.filter((d) => d.cat === t.id);
                      if (!list.length) return null;
                      return (
                        <div key={t.id} className="sub">
                          <h3>{t.title} <span className="count">{list.length}</span></h3>
                          <ul className="doc-list">{list.map((d) => <DocRow key={d.id} d={d} />)}</ul>
                        </div>
                      );
                    })}
                  </section>
                );
              return (
                <section key={c.id} id={`${view}-${c.id}`} className="cat-section">
                  <header className="cat-head">
                    <span className="cat-num">{String(c.n).padStart(2, "0")}</span>
                    <div>
                      <h2>{c.title}</h2>
                      {c.intro && <p className="cat-intro"><Checked text={c.intro} /></p>}
                    </div>
                  </header>
                  {c.subs.map((s) => {
                    const list = docs.filter((d) => d.sub === s);
                    if (!list.length) return null;
                    return (
                      <div key={s} className="sub">
                        <h3>{s} <span className="count">{list.length}</span></h3>
                        <ul className="doc-list">{list.map((d) => <DocRow key={d.id} d={d} />)}</ul>
                      </div>
                    );
                  })}
                </section>
              );
            })
          )}
        </div>
      </div>
      </div>
    </main>
  );
}
