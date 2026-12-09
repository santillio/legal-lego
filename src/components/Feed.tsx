"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CHECKED_AT, catalogFor } from "@/core/catalog";
import { FEED_URL, LABEL, RUBRICS, astanaNow, bundledFeed, dayParts, dotDate, mergeFeeds, titleOf, type Feed as FeedData, type FeedItem } from "@/core/feed";
import { NORMS, type Norm, type NormId } from "@/core/norms";
import { watcherPending, wordDiff, type Part } from "@/core/watcher";
import { AppLink, useGo } from "./link";
import { useLang } from "./lang";
import { STATUS_URL, WATCHER_OPEN, type Status } from "./Watcher";

/**
 * Главная: лента «Что меняется в праве Казахстана» — как юридический бюллетень.
 * Записи по дням, слева рубрика и время, справа заголовок, наша строка, источник и шаблоны, которых это касается.
 */
const PREFS = "lc-kz:feed";
const STEP = 14;
const BRANCH_ORDER = (() => {
  const n: Record<string, number> = {};
  for (const d of catalogFor("ru").DOCS) for (const b of d.branches) n[b] = (n[b] || 0) + 1;
  return catalogFor("ru").BRANCHES.map((b) => b.id).sort((a, b) => (n[b] || 0) - (n[a] || 0));
})();

const minusDays = (iso: string, d: number) => new Date(Date.parse(iso + "T00:00:00Z") - d * 864e5).toISOString().slice(0, 10);
const ext = { target: "_blank", rel: "noopener noreferrer" } as const;
const kazUrl = (u?: string) => (u ? u.replace("adilet.zan.kz/rus/", "adilet.zan.kz/kaz/") : u);

function Excerpt({ parts }: { parts: Part[] }) {
  const first = parts.findIndex((p) => p.changed);
  if (first < 0) return null;
  let last = first;
  parts.forEach((p, i) => { if (p.changed) last = i; });
  const from = Math.max(0, first - 16), to = Math.min(parts.length, last + 17);
  return (
    <div className="nf-diff" lang="ru">
      {from > 0 && "… "}
      {parts.slice(from, to).map((p, i) => (p.changed ? <ins key={i}>{p.text}</ins> : <span key={i}>{p.text}</span>))}
      {to < parts.length && " …"}
    </div>
  );
}

function Touch({ docs }: { docs: string[] }) {
  const { lang, t } = useLang();
  const [all, setAll] = useState(false);
  const cat = catalogFor(lang);
  const list = docs.map((id) => cat.getDoc(id)).filter(Boolean) as NonNullable<ReturnType<typeof cat.getDoc>>[];
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, 2);
  return (
    <div className="nf-touch">
      <b>{t("Касается:")}</b>{" "}
      {shown.map((d, i) => (
        <span key={d.id}>
          {i > 0 && ", "}
          <AppLink to={`/d/${d.id}`}>{d.title}</AppLink>
        </span>
      ))}
      {list.length > shown.length && (
        <>
          {" "}
          <button type="button" className="nf-linkish" onClick={() => setAll(true)}>{t("и ещё {n}", { n: list.length - shown.length })}</button>
        </>
      )}
    </div>
  );
}

function Item({ x, today }: { x: FeedItem; today: string }) {
  const { lang, t } = useLang();
  // Лента adilet приносит и старые акты с новой редакцией: принят давно — значит, это изменения, а не новый акт.
  const amended = x.kind === "act" && !!x.adopted && x.adopted < minusDays(x.date, 60);
  const [label, cls] = amended ? ["Изменения в акте", ""] : LABEL[x.kind];
  const title = titleOf(x, lang);
  const url = lang === "kk" ? kazUrl(x.url) : x.url;
  const host = url ? url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] : "";
  const norm: Norm | undefined = x.norms?.length ? (NORMS[x.norms[0] as NormId] as Norm) : undefined;
  const stillFlagged = !!norm && String(norm.source ?? "").startsWith("Adilet Watcher");
  const status = (lang === "kk" && x.statusKk) || x.status || "";
  const fresh = /рассмотрени|қарал/i.test(x.status || "");

  let note: string | undefined;
  if (x.kind === "check") note = stillFlagged ? t("Норма изменилась и ждёт проверки юриста. В шаблонах она помечена «проверить».") : t("Норма изменилась, юрист проверил новую редакцию: шаблоны обновлены.");
  else if (x.kind === "revision") note = t("Вышла новая редакция акта, на который ссылаются шаблоны. Робот сверит цитаты при утренней проверке.");
  else if (x.kind === "lost") note = t("Акт утратил силу или не действует. Нормы этого акта в шаблонах помечены «проверить».");
  else if (x.kind === "draft" && x.until) note = x.until >= today ? t("Проект на публичном обсуждении: замечания принимают на портале до {d}.", { d: dotDate(x.until) }) : t("Публичное обсуждение проекта завершилось {d}.", { d: dotDate(x.until) });
  else if (x.kind === "bill") note = fresh ? (x.docs.length ? t("Зарегистрирован в Курултае {d}. Когда закон примут, проверим затронутые шаблоны по новому тексту.", { d: dotDate(x.date) }) : t("Зарегистрирован в Курултае {d}.", { d: dotDate(x.date) })) : t("Новый статус в Курултае: {s}.", { s: status.toLowerCase() });
  else if (x.kind === "service") note = (lang === "kk" && x.noteKk) || x.note;

  const parts = x.kind === "check" && stillFlagged && norm?.was && norm.quote ? wordDiff(norm.was, norm.quote).now : null;
  const service = x.kind === "service";

  return (
    <article className={`nf-item nf-k-${x.kind}`}>
      <div className="nf-when">
        <span className={`nf-rub ${cls}`}>{t(label)}</span>
        {x.time && <span className="nf-time">{x.time}</span>}
      </div>
      <div className="nf-body">
        <h3 lang={title.lang}>
          {service && x.docs[0] ? <AppLink to={`/d/${x.docs[0]}`}>{title.text}</AppLink> : url ? <a href={url} {...ext}>{title.text}</a> : title.text}
        </h3>
        {note && <p>{note}</p>}
        {parts && <Excerpt parts={parts} />}
        <div className="nf-meta">
          {x.kind === "draft" && x.org && <span lang="kk">{x.org}</span>}
          {x.kind === "draft" && x.until && x.until >= today && <span className="nf-due">{t("Обсуждение до")} <b>{dotDate(x.until)}</b></span>}
          {x.kind === "bill" && <span>{t("Курултай")} · {t("статус:")} {status.toLowerCase()}</span>}
          {x.kind === "act" && lang === "ru" && x.name && <span>{x.name.replace(/\.$/, "")}</span>}
          {x.kind === "act" && lang === "kk" && x.type && <span>{t(x.type)}</span>}
          {x.kind === "revision" && x.rev && <span>{t("редакция от {d}", { d: dotDate(x.rev) })}</span>}
          {x.kind === "press" && <span>zakon.kz</span>}
          {url && <a href={url} {...ext}>{x.kind === "press" ? t("читать на сайте") : host} ↗</a>}
        </div>
        {!service && <Touch docs={x.docs} />}
      </div>
    </article>
  );
}

/** Новые акты и пресса за день: всё, что касается шаблонов, и ещё по пять записей; остальное по кнопке. */
const SHOWN = 5;
function DayItems({ list, today }: { list: FeedItem[]; today: string }) {
  const { t } = useLang();
  const [all, setAll] = useState(false);
  const hidden = new Set<string>();
  if (!all) for (const k of ["act", "press"]) list.filter((x) => x.kind === k && !x.docs.length).slice(SHOWN).forEach((x) => hidden.add(x.id));
  return (
    <>
      {list.filter((x) => !hidden.has(x.id)).map((x) => <Item key={x.id} x={x} today={today} />)}
      {hidden.size > 0 && <p className="nf-more-day"><button type="button" className="nf-linkish" onClick={() => setAll(true)}>{t("Ещё новые акты и заголовки прессы за этот день: {n}", { n: hidden.size })}</button></p>}
    </>
  );
}

/** Популярные документы на первом экране главной. */
const POPULAR = ["claims-01", "claims-06", "civil-01", "contracts-04", "contracts-08", "poa-01", "applications-11", "complaints-03", "claims-07", "corporate-02"];

export function Feed() {
  const { lang, t } = useLang();
  const go = useGo();
  const cat = catalogFor(lang);
  const [feed, setFeed] = useState<FeedData>(bundledFeed);
  const [status, setStatus] = useState<Status | null>(null);
  const [rub, setRub] = useState("all");
  const [ours, setOurs] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [moreBranches, setMoreBranches] = useState(false);
  const [days, setDays] = useState(STEP);
  const [q, setQ] = useState("");
  const [now, setNow] = useState<{ day: string; time: string } | null>(null);

  useEffect(() => {
    setNow(astanaNow());
    try {
      const p = JSON.parse(localStorage.getItem(PREFS) || "{}");
      if (typeof p.ours === "boolean") setOurs(p.ours);
      if (Array.isArray(p.branches)) setSel(p.branches.filter((b: unknown) => typeof b === "string"));
    } catch {}
    // Сначала состояние робота: свежую ленту запрашиваем, только если робот её уже собрал (feed: true).
    fetch(STATUS_URL, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: Status | null) => {
        if (!s) return;
        setStatus(s);
        if (s.feed) return fetch(FEED_URL, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).then((remote) => remote && setFeed(mergeFeeds(bundledFeed(), remote)));
      })
      .catch(() => {});
  }, []);
  const save = (o: boolean, b: string[]) => { try { localStorage.setItem(PREFS, JSON.stringify({ ours: o, branches: b })); } catch {} };
  const toggleBranch = (id: string) => { const next = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]; setSel(next); save(ours, next); };
  const toggleOurs = () => { setOurs(!ours); save(!ours, sel); };
  const reset = () => { setOurs(false); setSel([]); setRub("all"); save(false, []); };

  const today = now?.day ?? feed.items[0]?.date ?? "";
  const anchor = feed.items[0]?.date && feed.items[0].date > today ? feed.items[0].date : today;
  const since = anchor ? minusDays(anchor, days - 1) : "";
  const older = feed.items.some((x) => x.date < since);

  const filtered = useMemo(
    () => feed.items.filter((x) => x.date >= since && (!ours || x.docs.length > 0) && (!sel.length || x.branches.some((b) => sel.includes(b)))),
    [feed, since, ours, sel],
  );
  const counts: Record<string, number> = { all: filtered.length };
  for (const r of RUBRICS) counts[r.id] = filtered.filter((x) => r.kinds.includes(x.kind)).length;
  const rubric = RUBRICS.find((r) => r.id === rub);
  const visible = rubric ? filtered.filter((x) => rubric.kinds.includes(x.kind)) : filtered;
  const byDay: [string, FeedItem[]][] = [];
  for (const x of visible) {
    const last = byDay[byDay.length - 1];
    if (last && last[0] === x.date) last[1].push(x);
    else byDay.push([x.date, [x]]);
  }

  const pending = watcherPending(lang).length || (status?.flagged ?? 0);
  const checked = status?.updatedAt ? astanaNow(status.updatedAt) : null;
  const updated = feed.updatedAt ? astanaNow(feed.updatedAt) : null;
  const head = now ? dayParts(now.day, lang) : null;
  const branchTitle = (id: string) => cat.BRANCHES.find((b) => b.id === id)?.title ?? id;
  const shownBranches = moreBranches ? BRANCH_ORDER : BRANCH_ORDER.slice(0, 5).concat(sel.filter((b) => !BRANCH_ORDER.slice(0, 5).includes(b)));

  const search = (e: FormEvent) => {
    e.preventDefault();
    go(q.trim() ? `/documents?q=${encodeURIComponent(q.trim())}` : "/documents");
  };

  return (
    <main className="page nf">
      {/* Первый экран — документы (ревью v2, PROD-1); сводка Adilet Watcher — вторым экраном. */}
      <section className="home-docs" aria-labelledby="home-docs-h">
        <div className="wrap">
          <h1 id="home-docs-h">{t("Документы по праву Казахстана")}</h1>
          <p className="nf-lead">{t("Претензии, иски, жалобы, договоры и доверенности по шаблонам: заполните анкету, проверьте места с пометкой «проверить» и скачайте документ.")}</p>
          <form className="nf-find home-find" role="search" onSubmit={search}>
            <label htmlFor="nf-q">{t("Найти документ")}</label>
            <div className="nf-find-row">
              <input id="nf-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Например: претензия, доверенность, иск")} />
              <button type="submit">{t("Найти")}</button>
            </div>
          </form>
          <h2 className="home-pop-h">{t("Часто нужны")}</h2>
          <ul className="home-pop">
            {POPULAR.map((id) => cat.DOCS.find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => !!d).map((d) => (
              <li key={d.id}><AppLink to={`/d/${d.id}`}>{d.title}</AppLink></li>
            ))}
          </ul>
          <p className="nf-hint"><AppLink to="/documents">{t("Весь каталог: по отраслям права и видам документов")} →</AppLink></p>
        </div>
      </section>

      <div className="nf-head">
        <div className="wrap">
          <div>
            <div className="nf-date">
              {head && <b>{lang === "kk" ? `${cap(head.weekday)}, ${head.year} жылғы ${head.day}` : `${cap(head.weekday)}, ${head.day} ${head.year}`}</b>}
              {updated && <span>{updated.day === now?.day ? t("Лента обновлена в {time} по Астане", { time: updated.time }) : t("Лента обновлена {d} в {time} по Астане", { d: dotDate(updated.day), time: updated.time })}</span>}
              <span>{t("Источники: adilet, legalacts, Курултай, zakon.kz")}</span>
            </div>
            <h2 className="nf-title">{t("Сводка Adilet Watcher")}</h2>
            <p className="nf-lead">{t("Что меняется в праве Казахстана: поправки, проекты и законопроекты по дням. Отмечаем, что касается наших шаблонов, и сами правим тексты норм после проверки юристом.")} <AppLink to="/watcher">{t("Кто такой Adilet Watcher")}</AppLink></p>
          </div>
        </div>
      </div>

      <div className="wrap nf-grid">
        <div className="nf-feed">
          <div className="nf-tabs" role="group" aria-label={t("Рубрики")}>
            <button type="button" aria-pressed={rub === "all"} onClick={() => setRub("all")}>{t("Всё")}<span>{counts.all}</span></button>
            {RUBRICS.filter((r) => counts[r.id] > 0 || rub === r.id).map((r) => (
              <button key={r.id} type="button" aria-pressed={rub === r.id} onClick={() => setRub(r.id)}>{t(r.title)}<span>{counts[r.id]}</span></button>
            ))}
          </div>
          {byDay.map(([d, list]) => {
            const p = dayParts(d, lang);
            return (
              <section key={d} className="nf-day" aria-label={p.day}>
                <div className="nf-day-head"><h2>{p.day}</h2><span>{p.weekday}{d.slice(0, 4) !== today.slice(0, 4) ? `, ${p.year}` : ""}</span></div>
                <DayItems list={list} today={today} />
              </section>
            );
          })}
          {!visible.length && (
            <p className="nf-empty">
              {t("За эти дни под выбранные фильтры ничего нет.")} <button type="button" className="nf-linkish" onClick={reset}>{t("Сбросить фильтры")}</button>
            </p>
          )}
          {older && <p className="nf-more"><button type="button" className="nf-linkish" onClick={() => setDays(days + STEP)}>{t("Показать предыдущие две недели")}</button></p>}
        </div>

        <aside className="nf-rail" aria-label={t("Колонка ленты")}>
          <section>
            <h4><AppLink to="/watcher">Adilet Watcher</AppLink></h4>
            <div className="nf-stamp">
              <span className="nf-stamp-eye" aria-hidden="true">AW</span>
              <div>
                <p>{checked ? (checked.day === now?.day ? t("Сверка сегодня в {time} по Астане.", { time: checked.time }) : t("Сверка {d} в {time} по Астане.", { d: dotDate(checked.day), time: checked.time })) : t("Последняя ручная сверка {d}.", { d: CHECKED_AT })}</p>
                {pending > 0 && <p><button type="button" className="nf-linkish nf-red" onClick={() => dispatchEvent(new Event(WATCHER_OPEN))}>{t("Ждут проверки юриста: {n}", { n: pending })}</button></p>}
              </div>
            </div>
          </section>
          <section className="nf-filter">
            <h4>{t("Показывать в ленте")}</h4>
            <label><input type="checkbox" checked={ours} onChange={toggleOurs} /> {t("Только то, что касается шаблонов")}</label>
            {shownBranches.map((b) => (
              <label key={b}><input type="checkbox" checked={sel.includes(b)} onChange={() => toggleBranch(b)} /> {branchTitle(b)}</label>
            ))}
            <div className="nf-filter-foot">
              <button type="button" className="nf-linkish" onClick={() => setMoreBranches(!moreBranches)}>{moreBranches ? t("Свернуть") : t("Все отрасли")}</button>
              {(ours || sel.length > 0) && <button type="button" className="nf-linkish" onClick={reset}>{t("Сбросить фильтры")}</button>}
            </div>
          </section>
          <section>
            <h4>{t("Документы по отраслям")}</h4>
            <ul className="nf-branches">
              {BRANCH_ORDER.slice(0, 8).map((b) => <li key={b}><AppLink to={`/documents?b=${b}`}>{branchTitle(b)}</AppLink></li>)}
            </ul>
            <AppLink to="/documents" className="nf-all">{t("Весь каталог")} →</AppLink>
          </section>
          <section>
            <h4>{t("Откуда новости")}</h4>
            <p className="nf-src">
              {t("Новые акты и редакции берём с")} <a href="https://adilet.zan.kz" {...ext}>adilet.zan.kz</a>, {t("проекты актов с")} <a href="https://legalacts.egov.kz" {...ext}>legalacts.egov.kz</a>, {t("законопроекты с")} <a href="https://quryltai.kz" {...ext}>quryltai.kz</a>. {t("Из прессы показываем только заголовок и ссылку на")} <a href="https://www.zakon.kz" {...ext}>zakon.kz</a>.
            </p>
          </section>
        </aside>
      </div>
    </main>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
