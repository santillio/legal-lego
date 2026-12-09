"use client";

import { useEffect, useState } from "react";
import { CHECKED_AT, catT, getDoc } from "@/core/catalog";
import { quotesTotal, watcherPending, wordDiff, type Part } from "@/core/watcher";
import { AppLink } from "./link";
import { countWords } from "@/core/numbers";
import { useLang } from "./lang";

/**
 * Adilet Watcher в углу сайта: печать с глазом, которая следит за adilet.zan.kz.
 * Данные пишет робот (.github/workflows/adilet-watcher.yml) в ветку adilet-watcher-state.
 * Без сети показывает дату последней ручной сверки.
 */
const STATUS_URL = "https://raw.githubusercontent.com/santillio/legal-lego/adilet-watcher-state/status.json";
const REPORT_URL = "https://github.com/santillio/legal-lego/blob/adilet-watcher-state/last-report.md";
const OPEN_KEY = "lc-kz:watcher";
export const WATCHER_OPEN = "lc-kz:watcher-open";
export { STATUS_URL };

interface WatchEvent { date: string; ngr?: string; title: string; rev?: string; kind: "revision" | "lost" }
export interface Status { updatedAt?: string; feed?: boolean; checkedAt: string; acts: number; actsOk: number; quotes: number; quotesOk: number; flagged: number; events: WatchEvent[]; pr?: string | null }

const Parts = ({ parts, mark }: { parts: Part[]; mark: "del" | "ins" }) => (
  <>{parts.map((p, i) => (p.changed ? (mark === "del" ? <del key={i}>{p.text}</del> : <ins key={i}>{p.text}</ins>) : <span key={i}>{p.text}</span>))}</>
);

const ru = (iso?: string) => (iso ? iso.slice(0, 10).split("-").reverse().join(".") : "");

function Eye() {
  return (
    <svg className="watcher-eye" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="20" cy="20" r="14.5" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2.2" />
      <g className="watcher-lid">
        <path d="M9 20c3.2-5 7-7.4 11-7.4S27.8 15 31 20c-3.2 5-7 7.4-11 7.4S12.2 25 9 20Z" fill="var(--paper)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <g className="watcher-pupil">
          <circle cx="20" cy="20" r="4.4" fill="currentColor" />
          <circle cx="21.6" cy="18.4" r="1.2" fill="var(--paper)" />
        </g>
      </g>
    </svg>
  );
}

export function Watcher() {
  const { lang, t } = useLang();
  const [open, setOpen] = useState(false);
  const [s, setS] = useState<Status | null>(null);
  const [offline, setOffline] = useState(false);
  const [showPending, setShowPending] = useState(false);

  useEffect(() => {
    try { setOpen(localStorage.getItem(OPEN_KEY) === "1"); } catch {}
    fetch(STATUS_URL, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j: Status) => setS(j))
      .catch(() => setOffline(true));
  }, []);

  // Главная открывает список «Ждут проверки юриста» из своей колонки.
  useEffect(() => {
    const on = () => { setOpen(true); setShowPending(true); };
    addEventListener(WATCHER_OPEN, on);
    return () => removeEventListener(WATCHER_OPEN, on);
  }, []);

  const toggle = (v: boolean) => {
    setOpen(v);
    try { localStorage.setItem(OPEN_KEY, v ? "1" : "0"); } catch {}
  };
  const n = (x: number, forms: readonly [string, string, string], kk: string) => (lang === "kk" ? countWords(x, kk, false, "kk") : countWords(x, forms));
  // Нормы с правкой робота в самом сайте; если правка ещё в pull request, их видно только по счётчику робота.
  const list = watcherPending(lang);
  // Счётчик робота нужен, только пока его правка лежит в pull request и на сайт не попала.
  const pending = list.length || (s?.flagged ?? 0);
  const quotes = quotesTotal();

  return (
    <aside className={`watcher${open ? " is-open" : ""}`} aria-label="Adilet Watcher">
      {open && (
        <div className="watcher-card" role="dialog" aria-label="Adilet Watcher">
          <div className="watcher-top">
            <b>Adilet Watcher</b>
            <button type="button" className="watcher-x" onClick={() => toggle(false)} aria-label={t("Свернуть")}>×</button>
          </div>
          <p className="watcher-lead">{t("Каждый день сверяет акты и цитаты шаблонов с adilet.zan.kz. Если закон изменился, готовит правку и помечает её «проверить».")}</p>
          {s ? (
            <dl className="watcher-facts">
              <div><dt>{t("Последняя сверка")}</dt><dd>{ru(s.checkedAt)}</dd></div>
              <div><dt>{t("Под наблюдением")}</dt><dd>{n(s.acts, ["акт", "акта", "актов"], "акт")}</dd></div>
              <div><dt>{t("Цитаты совпадают дословно")}</dt><dd>{t("{a} из {b}", { a: Math.max(0, quotes - pending), b: quotes })}</dd></div>
              {pending > 0 && (
                <div className="watcher-pending">
                  <dt>
                    <button type="button" className="watcher-more" aria-expanded={showPending} onClick={() => setShowPending(!showPending)}>{t("Ждут проверки юриста")}</button>
                  </dt>
                  <dd>
                    <button type="button" className="watcher-more" aria-expanded={showPending} onClick={() => setShowPending(!showPending)}>{n(pending, ["норма", "нормы", "норм"], "норма")}</button>
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="watcher-lead muted">{offline ? t("Нет связи с роботом. Последняя сверка вручную: {d}.", { d: CHECKED_AT }) : t("Загружаю…")}</p>
          )}
          {showPending && (
            <div className="watcher-list">
              {list.length === 0 && s?.pr && <p>{t("Правка робота ещё не принята.")} <a href={s.pr} target="_blank" rel="noopener noreferrer">{t("Открыть правку")}</a></p>}
              {list.map((p) => (
                <section key={p.id} className="watcher-item">
                  <b>{p.cite}</b>
                  <p className="watcher-why">{p.reason}</p>
                  {p.was && p.now && p.was !== p.now && ((d) => (
                    <div className="watcher-diff" lang="ru">
                      <p className="was"><small>{t("Было")}</small><Parts parts={d.was} mark="del" /></p>
                      <p className="now"><small>{t("Стало")}</small><Parts parts={d.now} mark="ins" /></p>
                    </div>
                  ))(wordDiff(p.was, p.now))}
                  {p.docs.length > 0 && (
                    <p className="watcher-docs">
                      {t("В шаблонах:")}{" "}
                      {p.docs.map((d, i) => (
                        <span key={d}>{i > 0 && ", "}<AppLink to={`/d/${d}`}>{catT(getDoc(d)?.title ?? d, lang)}</AppLink></span>
                      ))}
                    </p>
                  )}
                  {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer">{t("Текст на adilet.zan.kz")}</a>}
                </section>
              ))}
            </div>
          )}
          {s && s.events.length > 0 && (
            <>
              <p className="watcher-sub">{t("Последние поправки")}</p>
              <ul className="watcher-events">
                {s.events.slice(0, 5).map((e, i) => (
                  <li key={i}>
                    <a href={`https://adilet.zan.kz/${lang === "kk" ? "kaz" : "rus"}/docs/${e.ngr}`} target="_blank" rel="noopener noreferrer">{e.title}</a>
                    <span>{e.kind === "lost" ? t("не действует") : t("редакция {d}", { d: ru(e.rev) })}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {s && s.events.length === 0 && <p className="watcher-sub muted">{t("Новых поправок к актам шаблонов пока нет.")}</p>}
          <AppLink to="/watcher" className="watcher-link">{t("Об Adilet Watcher")}</AppLink>
          <a className="watcher-link" href={REPORT_URL} target="_blank" rel="noopener noreferrer">{t("Отчёт последней сверки")}</a>
        </div>
      )}
      <button type="button" className="watcher-btn" onClick={() => toggle(!open)} aria-expanded={open} title={s ? t("Adilet Watcher: сверка {d}", { d: ru(s.checkedAt) }) : "Adilet Watcher"}>
        <Eye />
        {pending > 0 && <span className="watcher-dot" aria-label={t("Ждут проверки юриста")}>{pending}</span>}
      </button>
    </aside>
  );
}
