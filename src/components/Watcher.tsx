"use client";

import { useEffect, useState } from "react";
import { CHECKED_AT } from "@/core/catalog";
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

interface WatchEvent { date: string; ngr?: string; title: string; rev?: string; kind: "revision" | "lost" }
interface Status { checkedAt: string; acts: number; actsOk: number; quotes: number; quotesOk: number; flagged: number; events: WatchEvent[] }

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

  useEffect(() => {
    try { setOpen(localStorage.getItem(OPEN_KEY) === "1"); } catch {}
    fetch(STATUS_URL, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j: Status) => setS(j))
      .catch(() => setOffline(true));
  }, []);

  const toggle = (v: boolean) => {
    setOpen(v);
    try { localStorage.setItem(OPEN_KEY, v ? "1" : "0"); } catch {}
  };
  const n = (x: number, forms: readonly [string, string, string], kk: string) => (lang === "kk" ? countWords(x, kk, false, "kk") : countWords(x, forms));
  const pending = s?.flagged ?? 0;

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
              <div><dt>{t("Цитаты совпадают дословно")}</dt><dd>{t("{a} из {b}", { a: s.quotesOk, b: s.quotes })}</dd></div>
              {pending > 0 && <div className="watcher-pending"><dt>{t("Ждут проверки юриста")}</dt><dd>{n(pending, ["норма", "нормы", "норм"], "норма")}</dd></div>}
            </dl>
          ) : (
            <p className="watcher-lead muted">{offline ? t("Нет связи с роботом. Последняя сверка вручную: {d}.", { d: CHECKED_AT }) : t("Загружаю…")}</p>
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
