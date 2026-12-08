"use client";

import { useMemo, useState } from "react";
import { CHECKED_AT, ACT_GROUPS, ACTS, CATEGORIES, actCategories, searchActs } from "@/core/catalog";
import { Checked } from "./Shell";

export function Laws() {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<string>("");
  const list = useMemo(() => searchActs(q).filter((a) => !group || a.group === group), [q, group]);
  const lost = ACTS.filter((a) => a.lost).length;

  return (
    <main className="page">
      <section className="band band-compact">
        <div className="wrap">
          <h1>Нормативная база</h1>
          <p className="lead">Кодексы, законы, постановления Верховного и Конституционного судов, указы, приказы и международные договоры, на которые опираются документы. {lost} акта утратили силу: шаблоны на них не ссылаются.</p>
          <p className="band-note">Статусы проверены {CHECKED_AT}.</p>
        <div className="search-bar" role="search">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти акт: «ГПК», «нотариат», «банкротство», «№ 106-VIII»…" aria-label="Поиск по актам" />
          <div className="chips" role="group" aria-label="Вид акта">
            <button type="button" aria-pressed={!group} onClick={() => setGroup("")}>Все <span>{ACTS.length}</span></button>
            {ACT_GROUPS.map((g) => (
              <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)}>{g} <span>{ACTS.filter((a) => a.group === g).length}</span></button>
            ))}
          </div>
        </div>
        </div>
      </section>
      <div className="wrap">

      {ACT_GROUPS.filter((g) => !group || g === group).map((g) => {
        const acts = list.filter((a) => a.group === g);
        if (!acts.length) return null;
        return (
          <section key={g} className="law-group">
            <h2>{g} <span className="count">{acts.length}</span></h2>
            <div className="law-list">
              {acts.map((a, i) => (
                <article key={i} className={`law ${a.lost ? "law-lost" : ""}`}>
                  <div className="law-head">
                    <h3>{a.url ? <a href={a.url} target="_blank" rel="noopener noreferrer">{a.title}</a> : a.title}</h3>
                    {a.kind !== g && <span className="law-kind">{a.kind}</span>}
                    <span className={`badge ${a.lost ? "badge-lost" : "badge-ok"}`}>{a.lost ? "Утратил силу" : "Действует"}</span>
                  </div>
                  {a.req && a.req !== "—" && <p className="law-req"><Checked text={a.req} /></p>}
                  <p className="law-status"><Checked text={a.status} /></p>
                  {a.use && <p className="law-use"><span className="lbl">Для документов</span> <Checked text={a.use} /></p>}
                  <div className="law-cats">
                    {actCategories(a).length === CATEGORIES.length ? <span className="tag-cat">Все разделы</span> : actCategories(a).map((c) => <span key={c.id} className="tag-cat">{c.title}</span>)}
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
      {!list.length && <p className="empty">Ничего не нашлось.</p>}
      </div>
    </main>
  );
}
