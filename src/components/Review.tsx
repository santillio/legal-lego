"use client";

/**
 * Сверка норм юристом (/review). Внутренняя страница: в меню и в офлайн-файле её нет.
 * Решения хранятся в браузере (localStorage) и уходят в GitHub issue; из issue робот
 * (.github/workflows/norm-review.yml) собирает pull request. Токенов на странице нет.
 */
import { useEffect, useMemo, useState } from "react";
import { MAX_URL, issueBody, issueTitle, issueUrl, reviewItems, type Decision, type ReviewItem } from "@/core/review";
import { wordDiff, type Part } from "@/core/watcher";

const KEY = "lc-kz:review";
type Saved = Record<string, Decision>;

const Parts = ({ parts, mark }: { parts: Part[]; mark: "del" | "ins" }) => (
  <>{parts.map((p, i) => (p.changed ? (mark === "del" ? <del key={i}>{p.text}</del> : <ins key={i}>{p.text}</ins>) : <span key={i}>{p.text}</span>))}</>
);

const KIND: Record<ReviewItem["kind"], string> = {
  watcher: "Adilet Watcher нашёл новую редакцию",
  quote: "Цитата не сверена",
  act: "Акт не сверен",
  kk: "Казахский перевод цитаты",
};

function Item({ it, d, set }: { it: ReviewItem; d?: Decision; set: (d: Decision | null) => void }) {
  const [edit, setEdit] = useState(d?.action === "fix");
  const [text, setText] = useState(d?.text ?? it.text ?? "");
  const [note, setNote] = useState(d?.note ?? "");
  const base = { id: it.id, lang: it.lang };
  const save = (action: "ok" | "fix") => set({ ...base, action, ...(action === "fix" ? { text } : {}), ...(note.trim() ? { note: note.trim() } : {}) });
  const diff = it.was && it.text && it.was !== it.text ? wordDiff(it.was, it.text) : null;
  return (
    <article className={`rv-item${d ? ` rv-${d.action}` : ""}`} id={it.key} data-key={it.key}>
      <header>
        <b>{it.cite}</b>
        <span className="rv-kind">{KIND[it.kind]}</span>
      </header>
      <p className="rv-sum">{it.summary}{it.reason && !it.reason.startsWith("Сверено") && <> · <span className="rv-why">{it.reason}</span></>}</p>
      {diff ? (
        <div className="watcher-diff rv-diff">
          <p className="was"><small>Было в шаблонах</small><Parts parts={diff.was} mark="del" /></p>
          <p className="now"><small>Сейчас (текст adilet по данным робота)</small><Parts parts={diff.now} mark="ins" /></p>
        </div>
      ) : it.lang === "kk" ? (
        <div className="rv-pair">
          <p lang="ru"><small>Русский текст (сверен)</small>{it.ru}</p>
          <p lang="kk"><small>Казахский в шаблонах</small>{it.text}</p>
        </div>
      ) : (
        <p className="rv-text"><small>{it.kind === "act" ? "Название акта в шаблонах" : "Цитата в шаблонах"}</small>{it.text}</p>
      )}
      <p className="rv-links">
        {it.url && <a href={it.url} target="_blank" rel="noopener noreferrer">Официальный текст на adilet.zan.kz</a>}
        {it.docs.length > 0 && <span className="muted"> · в документах: {it.docs.slice(0, 4).map((x) => x.title).join("; ")}{it.docs.length > 4 ? ` и ещё ${it.docs.length - 4}` : ""}</span>}
      </p>
      {edit && (
        <div className="rv-edit">
          <label>
            {it.kind === "act" ? "Правильное название акта" : "Правильный текст"}
            <textarea lang={it.lang} rows={Math.min(10, Math.max(3, Math.ceil(text.length / 110)))} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <label>
            Комментарий (необязательно)
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="например: по ред. от 20.08.2026" />
          </label>
        </div>
      )}
      <div className="rv-actions">
        <button type="button" className={d?.action === "ok" ? "pri" : ""} aria-pressed={d?.action === "ok"} onClick={() => { setEdit(false); save("ok"); }}>Сверено</button>
        {!edit ? (
          <button type="button" aria-pressed={d?.action === "fix"} onClick={() => setEdit(true)}>Исправить</button>
        ) : (
          <button type="button" className={d?.action === "fix" ? "pri" : ""} disabled={!text.trim() || text.trim() === it.text} onClick={() => save("fix")}>{d?.action === "fix" ? "Исправление сохранено" : "Сохранить исправление"}</button>
        )}
        {(d || edit) && <button type="button" className="nf-linkish" onClick={() => { setEdit(false); setText(it.text ?? ""); setNote(""); set(null); }}>Отменить</button>}
      </div>
    </article>
  );
}

export function Review() {
  const items = useMemo(() => reviewItems(), []);
  const [tab, setTab] = useState<"ru" | "kk">("ru");
  const [saved, setSaved] = useState<Saved>({});
  const [sent, setSent] = useState<string | null>(null);
  useEffect(() => {
    try { setSaved(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch {}
  }, []);
  const store = (s: Saved) => { setSaved(s); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
  const known = new Set(items.map((i) => i.key));
  const decisions = Object.entries(saved).filter(([k]) => known.has(k)).map(([, d]) => d);
  const list = items.filter((i) => i.lang === tab);
  const count = (l: "ru" | "kk") => items.filter((i) => i.lang === l).length;
  const done = (l: "ru" | "kk") => decisions.filter((d) => d.lang === l).length;

  async function send() {
    const title = issueTitle(decisions);
    const body = issueBody(decisions, items);
    let url = issueUrl(title, body);
    if (url.length > MAX_URL) {
      // Длинный текст в адрес не влезет: копируем в буфер, в issue вставить Ctrl+V.
      try { await navigator.clipboard.writeText(body); } catch {}
      url = issueUrl(title, "Вставьте сюда текст из буфера обмена (Ctrl+V), затем нажмите Create / Submit new issue.");
      setSent("long");
    } else setSent("ok");
    window.open(url, "_blank", "noopener");
  }

  return (
    <main className="rv">
      <div className="wrap">
        <h1>Сверка норм</h1>
        <p className="rv-lead">
          Здесь всё, что в документах стоит с пометкой «проверить». Сверьте текст с adilet.zan.kz и нажмите «Сверено» или «Исправить».
          Когда закончите, нажмите «Отправить на сборку»: откроется GitHub с готовым issue, нажмите в нём Create. Робот за пару минут соберёт pull request,
          ссылка придёт комментарием в issue. В сайт правка попадёт только после вашего Merge.
        </p>
        <div className="chips rv-tabs" role="group" aria-label="Что сверяем">
          <button type="button" aria-pressed={tab === "ru"} onClick={() => setTab("ru")}>Нормы <span>{done("ru")}/{count("ru")}</span></button>
          <button type="button" aria-pressed={tab === "kk"} onClick={() => setTab("kk")}>Казахские цитаты <span>{done("kk")}/{count("kk")}</span></button>
        </div>
        {tab === "kk" && <p className="muted rv-note">Перевод сделан с русских цитат. Сверяйте с казахским текстом акта на adilet.zan.kz (ссылка ведёт на казахскую версию).</p>}
        {list.length === 0 && <p className="rv-empty">Здесь всё сверено.</p>}
        <div className="rv-list">
          {list.map((it) => (
            <Item key={it.key} it={it} d={saved[it.key]} set={(d) => { const s = { ...saved }; if (d) s[it.key] = d; else delete s[it.key]; store(s); }} />
          ))}
        </div>
      </div>
      <div className="rv-bar" role="region" aria-label="Решения">
        <div className="wrap">
          <span>Решений: <b>{decisions.length}</b>{decisions.length > 0 && <> (сверено {decisions.filter((d) => d.action === "ok").length}, исправлено {decisions.filter((d) => d.action === "fix").length})</>}</span>
          {sent === "ok" && <span className="rv-sent">Issue открыт в новой вкладке: нажмите в нём Create.</span>}
          {sent === "long" && <span className="rv-sent">Текст длинный и скопирован в буфер: вставьте его в issue (Ctrl+V) и нажмите Create.</span>}
          <span className="rv-bar-btns">
            {decisions.length > 0 && <button type="button" className="nf-linkish" onClick={() => { store({}); setSent(null); }}>Очистить</button>}
            <button type="button" className="pri" disabled={!decisions.length} onClick={send}>Отправить на сборку</button>
          </span>
        </div>
      </div>
    </main>
  );
}
