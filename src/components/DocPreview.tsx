"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { DocModel, Field, FormData, Run } from "@/core/types";

/** Правка значений прямо в документе: клик по подсвеченному месту открывает поле на месте. */
interface Edit {
  data: FormData;
  fields: Record<string, Field>;
  update: (key: string, value: string) => void;
  active: string | null;
  setActive: (key: string | null) => void;
}
const EditCtx = createContext<Edit | null>(null);

function InlineInput({ f, e }: { f: Field; e: Edit }) {
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select?.(); }, []);
  const close = () => e.setActive(null);
  const common = {
    ref,
    value: e.data[f.key] ?? "",
    "aria-label": f.label,
    placeholder: f.placeholder ?? f.label,
    onChange: (ev: { target: { value: string } }) => e.update(f.key, ev.target.value),
    onBlur: close,
    onKeyDown: (ev: React.KeyboardEvent) => {
      if (ev.key === "Escape" || (ev.key === "Enter" && (f.type !== "textarea" || ev.ctrlKey || ev.metaKey))) { ev.preventDefault(); close(); }
    },
  };
  return (
    <span className="inline-edit">
      <small>{f.label}</small>
      {f.type === "textarea" ? (
        <textarea {...common} rows={3} />
      ) : (
        <input {...common} type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"} step={f.type === "number" ? "any" : undefined} inputMode={f.type === "bin" || f.type === "iin" ? "numeric" : undefined} maxLength={f.type === "bin" || f.type === "iin" ? 12 : undefined} />
      )}
    </span>
  );
}

function R({ r, doc }: { r: Run; doc: DocModel }) {
  const e = useContext(EditCtx);
  if (typeof r === "string") return <>{r}</>;
  if ("norm" in r) return <sup>{doc.norms.indexOf(r.norm) + 1}</sup>;
  if ("flag" in r) return <span className="flag" title="Номер статьи и цитата набраны по памяти: сверьте с adilet.zan.kz">{r.flag}</span>;
  const field = r.field && e?.fields[r.field] ? r.field : null;
  const inner = "blank" in r ? r.blank : r.text;
  const cls = "blank" in r ? "blank" : undefined;
  if (!field || !e) {
    if (cls) return <span className={cls}>{inner}</span>;
    return "bold" in r && r.bold ? <b>{inner}</b> : <>{inner}</>;
  }
  if (e.active === field) return <InlineInput f={e.fields[field]} e={e} />;
  const content = "bold" in r && r.bold ? <b>{inner}</b> : inner;
  return (
    <span
      className={`fld${cls ? ` ${cls}` : ""}`}
      role="button"
      tabIndex={0}
      title={`Изменить: ${e.fields[field].label}`}
      onClick={() => e.setActive(field)}
      onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); e.setActive(field); } }}
    >{content}</span>
  );
}

const Line = ({ rs, doc }: { rs: Run[]; doc: DocModel }) => <>{rs.map((r, i) => <R key={i} r={r} doc={doc} />)}</>;

export function DocPreview({ doc, edit }: { doc: DocModel; edit?: Omit<Edit, "active" | "setActive"> }) {
  const [active, setActive] = useState<string | null>(null);
  const ctx = edit ? { ...edit, active, setActive } : null;
  return (
    <EditCtx.Provider value={ctx}>
      <article className={`sheet${edit ? " editable" : ""}`} aria-live="polite">
        {doc.blocks.map((b, i) => {
          switch (b.kind) {
            case "address":
              return <div key={i} className="to">{b.lines.map((l, j) => <div key={j}><Line rs={l} doc={doc} />{"​"}</div>)}</div>;
            case "title":
              return <h2 key={i}>{b.lines.map((l, j) => <div key={j}>{l}</div>)}</h2>;
            case "p":
              return <p key={i} className={b.align === "left" ? "left" : undefined}><Line rs={b.runs} doc={doc} /></p>;
            case "list": {
              const Tag = b.ordered ? "ol" : "ul";
              return <Tag key={i}>{b.items.map((it, j) => <li key={j}><Line rs={it} doc={doc} /></li>)}</Tag>;
            }
            case "sign":
              return <div key={i} className="sign"><span><Line rs={b.left} doc={doc} /></span><span>{b.right}</span></div>;
          }
        })}
      </article>
    </EditCtx.Provider>
  );
}
