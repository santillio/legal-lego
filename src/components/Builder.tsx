"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { blankLabels, compose, defaults, hasBlanks, hasFlags, matchWhen, startData, toPlainText, withoutFlags } from "@/core/doc";
import { NORMS, needsCheck, normLabel, normQuote, normSummary, type Norm } from "@/core/norms";
import type { Lang } from "@/core/i18n";
import { getTemplate } from "@/core/templates";
import type { Field, FormData } from "@/core/types";
import { DocPreview } from "./DocPreview";
import { useLang } from "./lang";

// v2: черновики больше не стартуют с примерных данных.
const KEY = (id: string) => `lc-kz:draft2:${id}`;
const FLAGS_KEY = "lc-kz:flags";

// Латиница в имени файла: часть браузеров отбрасывает кириллицу в атрибуте download.
const TR: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya", ә: "a", ғ: "g", қ: "q", ң: "n", ө: "o", ұ: "u", ү: "u", һ: "h", і: "i" };
function fileName(title: string, date?: string): string {
  const base = title.toLowerCase().split("").map((c) => TR[c] ?? c).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${base}${date ? `_${date}` : ""}.docx`;
}

/** onCheck — сколько норм собранного документа требуют проверки (для бейджа в шапке страницы). */
export function Builder({ templateId, onCheck }: { templateId: string; onCheck?: (n: number) => void }) {
  const { lang, t: ui } = useLang();
  // Язык документа: по умолчанию — язык интерфейса, можно переключить отдельно. Черновик общий для обоих языков.
  const [docLang, setDocLang] = useState<Lang>(lang);
  useEffect(() => setDocLang(lang), [lang]);
  const t = getTemplate(templateId, docLang)!;
  const [data, setData] = useState<FormData>(() => startData(t));
  const [msg, setMsg] = useState("");
  const [flags, setFlags] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY(t.id));
      if (saved) setData({ ...startData(t), ...JSON.parse(saved) });
      else {
        // Черновик прежней версии: переносим то, что пользователь ввёл сам, без примерных данных.
        const old = localStorage.getItem(`lc-kz:draft:${t.id}`);
        if (old) {
          const ex = defaults(t);
          const own = Object.fromEntries(Object.entries(JSON.parse(old) as FormData).filter(([k, v]) => v && v !== ex[k]));
          const next = { ...startData(t), ...own };
          setData(next);
          localStorage.setItem(KEY(t.id), JSON.stringify(next));
          localStorage.removeItem(`lc-kz:draft:${t.id}`);
        }
      }
      if (localStorage.getItem(FLAGS_KEY) === "0") setFlags(false);
    } catch {}
  }, [t]);

  const groups = useMemo(() => t.groupsFor?.(data) ?? t.groups, [t, data]);
  const fields = useMemo(() => Object.fromEntries(groups.flatMap((g) => g.fields).map((f) => [f.key, f])) as Record<string, Field>, [groups]);
  const toggleFlags = (on: boolean) => {
    setFlags(on);
    try { localStorage.setItem(FLAGS_KEY, on ? "1" : "0"); } catch {}
  };

  const update = (k: string, v: string) =>
    setData((d) => {
      const next = { ...d, [k]: v };
      try { localStorage.setItem(KEY(t.id), JSON.stringify(next)); } catch {}
      return next;
    });

  const full = useMemo(() => compose(t, data), [t, data]);
  const doc = useMemo(() => (flags ? full : withoutFlags(full)), [full, flags]);
  const warnings = useMemo(() => t.validate(data), [t, data]);
  const calc = t.calc?.(data) ?? [];
  const blocked = hasBlanks(doc) || warnings.some((w) => w.level === "error");
  const isUnverified = (n: Norm) => needsCheck(n, doc.lang);
  const unverified = doc.norms.filter((n) => isUnverified(NORMS[n])).length;
  useEffect(() => { onCheck?.(unverified); }, [onCheck, unverified]);

  // Во встроенном просмотре (iframe мессенджера, почты, чата) браузер обычно запрещает скачивание.
  const [framed, setFramed] = useState(false);
  useEffect(() => {
    try { setFramed(window.self !== window.top); } catch { setFramed(true); }
  }, []);
  const blanks = useMemo(() => blankLabels(doc), [doc]);
  const formRef = useRef<HTMLFormElement>(null);

  // Анкета на десктопе прокручивается сама (sticky под шапкой): высоту шапки отдаём в CSS как --head-h,
  // шапка бывает в одну и в две строки.
  // Пока анкета не доехала до шапки (верх страницы), её высота — до низа экрана, чтобы кнопки были видны сразу.
  useEffect(() => {
    const head = document.querySelector<HTMLElement>(".site-head");
    const form = formRef.current;
    let raf = 0;
    const set = () => {
      raf = 0;
      const h = head ? Math.round(head.getBoundingClientRect().height) : 61;
      document.documentElement.style.setProperty("--head-h", `${h}px`);
      if (!form) return;
      // Верх анкеты без учёта sticky: верх колонки сетки.
      const top = form.parentElement?.getBoundingClientRect().top ?? 0;
      // Кнопка Adilet Watcher висит в левом нижнем углу: если она над колонкой анкеты, кнопки анкеты встают выше неё.
      const w = document.querySelector(".watcher-btn")?.getBoundingClientRect();
      const below = w && w.width && w.right > form.getBoundingClientRect().left ? window.innerHeight - w.top + 8 : 12;
      form.style.setProperty("--form-max", `${Math.round(window.innerHeight - Math.max(top, h + 12) - below)}px`);
    };
    const tick = () => { if (!raf) raf = requestAnimationFrame(set); };
    set();
    const ro = typeof ResizeObserver === "undefined" || !head ? null : new ResizeObserver(tick);
    ro?.observe(head!);
    window.addEventListener("resize", tick);
    window.addEventListener("scroll", tick, { passive: true });
    return () => { ro?.disconnect(); cancelAnimationFrame(raf); window.removeEventListener("resize", tick); window.removeEventListener("scroll", tick); };
  }, []);
  // Клик по полю в документе подкручивает анкету к этому полю — только внутри анкеты, страница не прыгает.
  const showField = (key: string) => {
    const form = formRef.current;
    const el = document.getElementById(`${t.id}-${key}`);
    if (!form || !el || form.scrollHeight <= form.clientHeight) return;
    const fr = form.getBoundingClientRect();
    const er = (el.closest("div, label") ?? el).getBoundingClientRect();
    const bar = form.querySelector<HTMLElement>(".actions")?.offsetHeight ?? 0;
    if (er.top >= fr.top && er.bottom <= fr.bottom - bar) return;
    const top = form.scrollTop + er.top - fr.top - 16;
    const smooth = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    form.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
  };

  async function download() {
    const name = fileName(t.title, data.date);
    try {
      const { docxBlob } = await import("@/core/render/docx");
      const blob = await docxBlob(doc);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setMsg(ui("Файл {f} сохранён в папку загрузок браузера.", { f: name }));
    } catch (e) {
      console.error("Legal Lego: не удалось собрать .docx", e);
      setMsg(ui("Не получилось собрать .docx. Скопируйте текст кнопкой «Копировать» и вставьте в Word."));
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(toPlainText(doc));
      setMsg(ui("Текст скопирован."));
    } catch {
      setMsg(ui("Браузер не дал скопировать — выделите текст вручную."));
    }
  }

  // Удаляет черновик этого шаблона из браузера (см. «Хранение данных в браузере»).
  const removeDraft = () => {
    setData(startData(t));
    try { localStorage.removeItem(KEY(t.id)); } catch {}
    setMsg(ui("Черновик удалён из браузера."));
  };

  return (
    <div className="builder">
      <form ref={formRef} className="form" onSubmit={(e) => e.preventDefault()}>
        <div className="form-top">
          <h2 className="form-title">{ui("Анкета")}</h2>
          <div className="lang-switch small" role="group" aria-label={ui("Язык документа")} title={ui("Язык документа")}>
            <button type="button" aria-pressed={docLang === "ru"} onClick={() => setDocLang("ru")}>RU</button>
            <button type="button" aria-pressed={docLang === "kk"} onClick={() => setDocLang("kk")}>ҚАЗ</button>
          </div>
        </div>
        {groups.map((g) => {
          // Поля, которые не относятся к выбранному виду документа, скрываем; пустую группу — целиком.
          const shown = g.fields.filter((f) => matchWhen(data, f.when));
          if (!shown.length) return null;
          return (
          <fieldset key={g.title}>
            <legend>{g.title}</legend>
            {shown.map((f) => {
              const id = `${t.id}-${f.key}`;
              const v = data[f.key] ?? "";
              if (f.type === "select")
                return (
                  <div key={f.key}>
                    <label htmlFor={id}>{f.label}</label>
                    <select id={id} value={v || f.options?.[0]?.value} onChange={(e) => update(f.key, e.target.value)}>
                      {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    {f.hint && <small className="hint">{f.hint}</small>}
                  </div>
                );
              if (f.type === "checkbox")
                return (
                  <label key={f.key} className="chk" htmlFor={id}>
                    <input id={id} type="checkbox" checked={!!v} onChange={(e) => update(f.key, e.target.checked ? "1" : "")} />
                    {f.label}
                  </label>
                );
              return (
                <div key={f.key}>
                  <label htmlFor={id}>{f.label}{f.required ? " *" : ""}</label>
                  {f.type === "textarea" ? (
                    <textarea id={id} value={v} placeholder={f.placeholder ?? f.label} onChange={(e) => update(f.key, e.target.value)} />
                  ) : (
                    <input
                      id={id}
                      value={v}
                      placeholder={f.placeholder ?? f.label}
                      type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                      inputMode={f.type === "bin" || f.type === "iin" ? "numeric" : f.type === "number" ? "decimal" : undefined}
                      maxLength={f.type === "bin" || f.type === "iin" ? 12 : undefined}
                      step={f.type === "number" ? "any" : undefined}
                      min={f.type === "number" ? 0 : undefined}
                      onChange={(e) => update(f.key, e.target.value)}
                    />
                  )}
                  {f.hint && <small className="hint">{f.hint}</small>}
                </div>
              );
            })}
          </fieldset>
          );
        })}
        <div className="actions">
          <button type="button" className="pri" onClick={download} disabled={blocked} title={blocked ? ui("Заполните поля и исправьте ошибки") : undefined}>{ui("Скачать .docx")}</button>
          <button type="button" onClick={copy}>{ui("Копировать")}</button>
          <button type="button" onClick={() => window.print()}>{ui("Печать")}</button>
          <button type="button" onClick={removeDraft}>{ui("Удалить черновик")}</button>
        </div>
        {blocked && blanks.length > 0 && (
          <p className="muted dl-why">
            {ui("Скачать можно, когда заполнены все места, подсвеченные в документе. Осталось: {n}.", { n: blanks.length })}{" "}
            {blanks.slice(0, 4).join("; ")}{blanks.length > 4 ? "…" : ""}
          </p>
        )}
        {framed && <p className="warn">{ui("Файл открыт во встроенном просмотре, а там браузер может не дать скачать документ. Сохраните legal-lego.html на компьютер и откройте двойным кликом в Chrome, Edge или Firefox.")}</p>}
        <p role="status" className="muted">{msg}</p>
      </form>

      <div className="side">
        <DocPreview doc={doc} edit={{ data, fields, update, onOpen: showField }} />
        <section className="notes">
          <h3>{ui("Проверки и нормы")}</h3>
          {warnings.map((w, i) => <p key={i} className={w.level === "error" ? "err" : "warn"}>{w.text}</p>)}
          {calc.length > 0 && (
            <div className="calc">{calc.map((c) => <div key={c.label}><small>{c.label}</small><strong>{c.value}</strong></div>)}</div>
          )}
          {doc.norms.map((id, i) => {
            const n: Norm = NORMS[id];
            return (
              <div key={id} className="norm">
                <b>{i + 1}</b>
                <span>{normLabel(n, docLang)}. {normSummary(n, docLang)}</span>
                <span className={`tag ${isUnverified(n) ? "no" : "ok"}`}>{isUnverified(n) ? ui("проверить") : ui("сверено")}</span>
                {n.quote && <q className="norm-quote">{normQuote(n, docLang)}</q>}
              </div>
            );
          })}
          {unverified > 0 && <p className="muted small">{ui("Нормы с пометкой «проверить» не сверены с официальным текстом (в казахском документе — цитаты в переводе). Юрист сверяет их с adilet.zan.kz до отправки документа.")}</p>}
          {docLang === "kk" && <p className="muted small">{ui("Казахский текст документа переведён автоматически: перед отправкой его вычитывает юрист, владеющий казахским языком.")}</p>}
          {(hasFlags(full)) && (
            <label className="chk small">
              <input type="checkbox" checked={flags} onChange={(e) => toggleFlags(e.target.checked)} />
              {ui("Показывать пометки «проверить» в тексте и в выгрузке (снимите, когда сверили)")}
            </label>
          )}
        </section>
      </div>
    </div>
  );
}
