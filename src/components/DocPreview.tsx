import type { DocModel, Run } from "@/core/types";

function R({ r, doc }: { r: Run; doc: DocModel }) {
  if (typeof r === "string") return <>{r}</>;
  if ("text" in r) return r.bold ? <b>{r.text}</b> : <>{r.text}</>;
  if ("blank" in r) return <span className="blank">{r.blank}</span>;
  return <sup>{doc.norms.indexOf(r.norm) + 1}</sup>;
}

const Line = ({ rs, doc }: { rs: Run[]; doc: DocModel }) => <>{rs.map((r, i) => <R key={i} r={r} doc={doc} />)}</>;

export function DocPreview({ doc }: { doc: DocModel }) {
  return (
    <article className="sheet" aria-live="polite">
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
  );
}
