"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { overrideKey } from "@/core/doc";
import type { DocModel, Field, FormData, Run } from "@/core/types";
import { useLang } from "./lang";

/** Правка значений прямо в документе: клик по подсвеченному месту открывает поле на месте. */
interface Edit {
  data: FormData;
  fields: Record<string, Field>;
  update: (key: string, value: string) => void;
  /** Открытое место правки: одно поле может стоять в документе несколько раз (шапка, текст, подпись). */
  active: string | null;
  setActive: (occurrence: string | null) => void;
  /** Поля, которые стоят в документе больше одного раза: для них есть правка «только здесь». */
  multi: Set<string>;
  /** Открыли правку поля в документе: анкета подкручивается к этому полю. */
  onOpen?: (field: string) => void;
}

type TextRun = Extract<Run, { text: string }>;
const EditCtx = createContext<Edit | null>(null);

function InlineInput({ f, e, r }: { f: Field; e: Edit; r: TextRun | null }) {
  const { t } = useLang();
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const occ = r?.occ;
  const ov = occ ? overrideKey(occ) : null;
  const original = useRef({ field: e.data[f.key] ?? "", here: ov ? e.data[ov] ?? "" : "" });
  // «Только здесь» — по умолчанию, если это место уже отличается от анкеты (склонено или исправлено вручную).
  const [here, setHere] = useState(!!r?.own && !!ov);
  useEffect(() => { ref.current?.focus(); ref.current?.select?.(); }, []);
  const close = () => e.setActive(null);
  const value = here && ov ? e.data[ov] || r?.text || "" : e.data[f.key] ?? "";
  const set = (v: string) => (here && ov ? e.update(ov, v) : e.update(f.key, v));
  const toggle = (on: boolean) => {
    if (!ov) return;
    // Включили — место начинает жить своей жизнью с текущего текста; выключили — снова берёт значение из анкеты.
    e.update(ov, on ? r?.text ?? e.data[f.key] ?? "" : "");
    setHere(on);
    ref.current?.focus();
  };
  const canSplit = !!ov && (e.multi.has(f.key) || !!r?.own);
  const common = {
    ref,
    value,
    "aria-label": f.label,
    placeholder: f.placeholder ?? f.label,
    onChange: (ev: { target: { value: string } }) => set(ev.target.value),
    onKeyDown: (ev: React.KeyboardEvent) => {
      // Escape — отмена правки, Enter (в многострочном поле — Ctrl+Enter) — готово.
      if (ev.key === "Escape") {
        ev.preventDefault();
        e.update(f.key, original.current.field);
        if (ov) e.update(ov, original.current.here);
        close();
      } else if (ev.key === "Enter" && (f.type !== "textarea" || ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); close(); }
    },
  };
  return (
    <span
      className="inline-edit"
      onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) close(); }}
    >
      <small>{f.label}</small>
      {f.type === "textarea" ? (
        <textarea {...common} rows={3} />
      ) : (
        <input {...common} type={here ? "text" : f.type === "number" ? "number" : f.type === "date" ? "date" : "text"} step={!here && f.type === "number" ? "any" : undefined} inputMode={f.type === "bin" || f.type === "iin" ? "numeric" : undefined} maxLength={f.type === "bin" || f.type === "iin" ? 12 : undefined} />
      )}
      {canSplit && (
        // mousedown не забирает фокус у поля: иначе правка закрылась бы при клике по флажку.
        <label className="here-toggle" onMouseDown={(ev) => ev.preventDefault()}>
          <input type="checkbox" checked={here} onChange={(ev) => toggle(ev.target.checked)} />
          {t("Только в этом месте (анкета не меняется)")}
        </label>
      )}
    </span>
  );
}

function R({ r, doc, at }: { r: Run; doc: DocModel; at: string }) {
  const e = useContext(EditCtx);
  const { t } = useLang();
  if (typeof r === "string") return <>{r}</>;
  if ("norm" in r) return <sup>{doc.norms.indexOf(r.norm) + 1}</sup>;
  if ("flag" in r) return <span className="flag" title={t("Не сверено с официальным текстом: сверьте с adilet.zan.kz")}>{r.flag}</span>;
  const field = r.field && e?.fields[r.field] ? r.field : null;
  const inner = "blank" in r ? r.blank : r.text;
  const cls = "blank" in r ? "blank" : undefined;
  if (!field || !e) {
    if (cls) return <span className={cls}>{inner}</span>;
    return "bold" in r && r.bold ? <b>{inner}</b> : <>{inner}</>;
  }
  const tr = "text" in r ? r : null;
  if (e.active === at) return <InlineInput f={e.fields[field]} e={e} r={tr} />;
  const content = "bold" in r && r.bold ? <b>{inner}</b> : inner;
  const own = tr?.own === "here" ? ` ${t("(исправлено только здесь)")}` : tr?.own === "case" ? ` ${t("(склонено автоматически)")}` : "";
  return (
    <span
      className={`fld${cls ? ` ${cls}` : ""}${tr?.own === "here" ? " fld-own" : ""}`}
      role="button"
      tabIndex={0}
      title={`${t("Изменить")}: ${e.fields[field].label}${own}`}
      onClick={() => { e.setActive(at); e.onOpen?.(field); }}
      onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); e.setActive(at); e.onOpen?.(field); } }}
    >{content}</span>
  );
}

const Line = ({ rs, doc, at }: { rs: Run[]; doc: DocModel; at: string }) => <>{rs.map((r, i) => <R key={i} r={r} doc={doc} at={`${at}.${i}`} />)}</>;

export function DocPreview({ doc, edit }: { doc: DocModel; edit?: Omit<Edit, "active" | "setActive" | "multi"> }) {
  const [active, setActive] = useState<string | null>(null);
  const multi = useMemo(() => {
    const n = new Map<string, number>();
    const add = (rs: Run[]) => rs.forEach((r) => { if (typeof r === "object" && "field" in r && r.field) n.set(r.field, (n.get(r.field) ?? 0) + 1); });
    for (const b of doc.blocks) {
      if (b.kind === "p") add(b.runs);
      else if (b.kind === "address") b.lines.forEach(add);
      else if (b.kind === "list") b.items.forEach(add);
      else if (b.kind === "sign") add(b.left);
    }
    return new Set([...n].filter(([, c]) => c > 1).map(([k]) => k));
  }, [doc]);
  const ctx = edit ? { ...edit, active, setActive, multi } : null;
  return (
    <EditCtx.Provider value={ctx}>
      <article className={`sheet${edit ? " editable" : ""}`} aria-live="polite">
        {doc.blocks.map((b, i) => {
          switch (b.kind) {
            case "address":
              return <div key={i} className="to">{b.lines.map((l, j) => <div key={j}><Line rs={l} doc={doc} at={`${i}.${j}`} />{"​"}</div>)}</div>;
            case "title":
              return <h2 key={i}>{b.lines.map((l, j) => <div key={j}>{l}</div>)}</h2>;
            case "p":
              return <p key={i} className={b.align === "left" ? "left" : undefined}><Line rs={b.runs} doc={doc} at={`${i}`} /></p>;
            case "list": {
              const Tag = b.ordered ? "ol" : "ul";
              return <Tag key={i}>{b.items.map((it, j) => <li key={j}><Line rs={it} doc={doc} at={`${i}.${j}`} /></li>)}</Tag>;
            }
            case "sign":
              return <div key={i} className="sign"><span><Line rs={b.left} doc={doc} at={`${i}`} /></span><span>{b.right}</span></div>;
          }
        })}
      </article>
    </EditCtx.Provider>
  );
}
