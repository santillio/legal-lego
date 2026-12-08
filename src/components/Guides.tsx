"use client";

import { useMemo, useState } from "react";
import { BRANCHES, getDoc } from "@/core/catalog";
import { GUIDES, getGuide, type Guide, type GuideStep } from "@/core/guides";
import { NORMS, needsQuoteCheck, normLabel, type Norm, type NormId } from "@/core/norms";
import { AppLink } from "./link";
import { Checked } from "./Shell";

const low = (s: string) => s.toLowerCase().replace(/ё/g, "е");

function searchGuides(q: string): Guide[] {
  const ws = low(q).split(/\s+/).filter(Boolean).map((w) => (w.length > 5 ? w.slice(0, -2) : w));
  if (!ws.length) return GUIDES;
  return GUIDES.filter((g) => {
    const docs = g.steps.flatMap((s) => s.docs ?? []).map((id) => getDoc(id)?.title ?? "").join(" ");
    const hay = low(`${g.title} ${g.who} ${g.summary} ${g.steps.map((s) => `${s.title} ${s.text}`).join(" ")} ${docs}`);
    return ws.every((w) => hay.includes(w));
  });
}

const branchTitle = (id: string) => BRANCHES.find((b) => b.id === id)?.title ?? "";

export function GuideList() {
  const [q, setQ] = useState("");
  const list = useMemo(() => searchGuides(q), [q]);

  return (
    <main className="page">
      <section className="band band-compact">
        <div className="wrap">
          <h1>Гайды</h1>
          <p className="lead">Что делать по шагам: куда идти, какие документы подавать и в каком порядке, как их заполнить, какие сроки и пошлины. На каждом шаге есть ссылки на нормы и на конструктор нужного документа.</p>
          <div className="search-bar" role="search">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти: «долг», «увольнение», «наследство», «штраф»…" aria-label="Поиск по гайдам" />
          </div>
        </div>
      </section>
      <div className="wrap">
        <ul className="guide-grid">
          {list.map((g) => (
            <li key={g.id}>
              <AppLink to={`/g/${g.id}`} className="guide-card">
                <span className="guide-branch">{branchTitle(g.branch)}</span>
                <span className="guide-title">{g.title}</span>
                <span className="guide-who">{g.who}</span>
                <span className="guide-meta">{g.steps.length} {stepsWord(g.steps.length)} · {g.time}</span>
              </AppLink>
            </li>
          ))}
        </ul>
        {!list.length && <p className="empty">Ничего не нашлось. Попробуйте другое слово.</p>}
      </div>
    </main>
  );
}

export function stepsWord(n: number) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return "шаг";
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return "шага";
  return "шагов";
}

function NormItem({ id }: { id: NormId }) {
  const n: Norm = NORMS[id];
  const check = n.status === "unverified" || needsQuoteCheck(n);
  return (
    <li className="norm">
      <span>{normLabel(n)}. {n.summary}</span>
      <span className={`tag ${check ? "no" : "ok"}`}>{check ? "проверить" : "сверено"}</span>
      {n.quote && <q className="norm-quote">{n.quote}</q>}
    </li>
  );
}

function Step({ s, i }: { s: GuideStep; i: number }) {
  const rows: [string, string | undefined][] = [["Куда", s.where], ["Срок", s.term], ["Пошлина", s.fee]];
  return (
    <li className="g-step">
      <span className="g-num" aria-hidden="true">{i + 1}</span>
      <div className="g-body">
        <h2>{s.title}</h2>
        <p><Checked text={s.text} /></p>
        {rows.some(([, v]) => v) && (
          <dl className="g-facts">
            {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd><Checked text={v!} /></dd></div>)}
          </dl>
        )}
        {s.fill && (
          <div className="g-list">
            <h3>Как заполнить</h3>
            <ul>{s.fill.map((f) => <li key={f}><Checked text={f} /></li>)}</ul>
          </div>
        )}
        {s.attach && (
          <div className="g-list">
            <h3>Приложить</h3>
            <ul>{s.attach.map((f) => <li key={f}><Checked text={f} /></li>)}</ul>
          </div>
        )}
        {s.docs && s.docs.length > 0 && (
          <div className="g-docs">
            {s.docs.map((id) => {
              const d = getDoc(id);
              return d ? <AppLink key={id} to={`/d/${id}`} className="g-doc">{d.title} →</AppLink> : null;
            })}
          </div>
        )}
        {s.norms && s.norms.length > 0 && (
          <details className="g-norms">
            <summary>Нормы: {s.norms.map((id) => normLabel(NORMS[id])).join("; ")}</summary>
            <ul>{s.norms.map((id) => <NormItem key={id} id={id} />)}</ul>
          </details>
        )}
      </div>
    </li>
  );
}

export function GuideView({ id }: { id: string }) {
  const g = getGuide(id)!;
  const i = GUIDES.indexOf(g);
  const prev = GUIDES[i - 1];
  const next = GUIDES[i + 1];
  const docs = [...new Set(g.steps.flatMap((s) => s.docs ?? []))].map(getDoc).filter((d) => !!d);

  return (
    <main className="wrap page guide-page">
      <nav className="crumbs" aria-label="Путь">
        <AppLink to="/guides">Гайды</AppLink>
        <span aria-hidden="true">/</span>
        <span>{branchTitle(g.branch)}</span>
      </nav>
      <header className="guide-head">
        <h1>{g.title}</h1>
        <p className="guide-lead">{g.summary}</p>
        <dl className="g-facts g-top">
          <div><dt>Кому</dt><dd>{g.who}</dd></div>
          <div><dt>Сколько займёт</dt><dd>{g.time}</dd></div>
        </dl>
      </header>

      <div className="guide-layout">
        <ol className="g-steps">{g.steps.map((s, k) => <Step key={k} s={s} i={k} />)}</ol>
        <aside className="guide-aside">
          {docs.length > 0 && (
            <section>
              <h2>Документы по этому гайду</h2>
              <ul className="mini-list">{docs.map((d) => <li key={d.id}><AppLink to={`/d/${d.id}`}>{d.title}</AppLink></li>)}</ul>
            </section>
          )}
          {g.pitfalls && (
            <section className="g-pitfalls">
              <h2>Частые ошибки</h2>
              <ul>{g.pitfalls.map((p) => <li key={p}><Checked text={p} /></li>)}</ul>
            </section>
          )}
          <section className="g-note">
            <p>Пометка <span className="chk-tag">проверить</span> значит, что срок, сумма или номер статьи не сверены с adilet.zan.kz. Сверьте до подачи.</p>
            {g.sources?.map((s) => <p key={s} className="muted small">Сверено: {s}</p>)}
          </section>
        </aside>
      </div>

      <nav className="pager" aria-label="Соседние гайды">
        {prev ? <AppLink to={`/g/${prev.id}`} className="pager-prev"><small>← Предыдущий</small>{prev.title}</AppLink> : <span />}
        {next ? <AppLink to={`/g/${next.id}`} className="pager-next"><small>Следующий →</small>{next.title}</AppLink> : <span />}
      </nav>
    </main>
  );
}
