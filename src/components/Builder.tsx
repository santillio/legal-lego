"use client";

import { useEffect, useMemo, useState } from "react";
import { compose, defaults, emptyData, hasBlanks, toPlainText } from "@/core/doc";
import { NORMS, normLabel } from "@/core/norms";
import { getTemplate } from "@/core/templates";
import type { FormData } from "@/core/types";
import { DocPreview } from "./DocPreview";

const KEY = (id: string) => `lc-kz:draft:${id}`;

export function Builder({ templateId }: { templateId: string }) {
  const t = getTemplate(templateId)!;
  const [data, setData] = useState<FormData>(() => defaults(t));
  const [msg, setMsg] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY(t.id));
      if (saved) setData({ ...defaults(t), ...JSON.parse(saved) });
    } catch {}
  }, [t]);

  const update = (k: string, v: string) =>
    setData((d) => {
      const next = { ...d, [k]: v };
      try { localStorage.setItem(KEY(t.id), JSON.stringify(next)); } catch {}
      return next;
    });

  const doc = useMemo(() => compose(t, data), [t, data]);
  const warnings = useMemo(() => t.validate(data), [t, data]);
  const calc = t.calc?.(data) ?? [];
  const blocked = hasBlanks(doc) || warnings.some((w) => w.level === "error");
  const unverified = doc.norms.filter((n) => NORMS[n].status === "unverified").length;

  async function download() {
    const { docxBlob } = await import("@/core/render/docx");
    const blob = await docxBlob(doc);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${t.title} ${data.date || ""}.docx`.trim();
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(toPlainText(doc));
      setMsg("Текст скопирован.");
    } catch {
      setMsg("Браузер не дал скопировать — выделите текст вручную.");
    }
  }

  const reset = (to: FormData) => {
    setData(to);
    try { localStorage.setItem(KEY(t.id), JSON.stringify(to)); } catch {}
  };

  return (
    <main className="builder">
      <form className="form" onSubmit={(e) => e.preventDefault()}>
        <h1>{t.title}</h1>
        {t.groups.map((g) => (
          <fieldset key={g.title}>
            <legend>{g.title}</legend>
            {g.fields.map((f) => {
              const id = `${t.id}-${f.key}`;
              const v = data[f.key] ?? "";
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
                    <textarea id={id} value={v} onChange={(e) => update(f.key, e.target.value)} />
                  ) : (
                    <input
                      id={id}
                      value={v}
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
        ))}
        <div className="actions">
          <button type="button" className="pri" onClick={download} disabled={blocked} title={blocked ? "Заполните поля и исправьте ошибки" : undefined}>Скачать .docx</button>
          <button type="button" onClick={copy}>Копировать текст</button>
          <button type="button" onClick={() => window.print()}>Печать / PDF</button>
          <button type="button" onClick={() => reset(defaults(t))}>Пример</button>
          <button type="button" onClick={() => reset(emptyData(t))}>Очистить</button>
        </div>
        <p role="status" className="muted">{msg}</p>
      </form>

      <div className="side">
        <DocPreview doc={doc} />
        <section className="notes">
          <h3>Проверки и нормы</h3>
          {warnings.map((w, i) => <p key={i} className={w.level === "error" ? "err" : "warn"}>{w.text}</p>)}
          {calc.length > 0 && (
            <div className="calc">{calc.map((c) => <div key={c.label}><small>{c.label}</small><strong>{c.value}</strong></div>)}</div>
          )}
          {doc.norms.map((id, i) => {
            const n = NORMS[id];
            return (
              <div key={id} className="norm">
                <b>{i + 1}</b>
                <span>{normLabel(n)}. {n.summary}</span>
                <span className={`tag ${n.status === "verified" ? "ok" : "no"}`}>{n.status === "verified" ? "сверено" : "проверить"}</span>
              </div>
            );
          })}
          {unverified > 0 && <p className="muted small">Нормы с пометкой «проверить» юрист сверяет с adilet.zan.kz до отправки документа.</p>}
        </section>
      </div>
    </main>
  );
}
