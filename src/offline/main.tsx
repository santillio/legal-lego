/**
 * Офлайн-версия: один HTML-файл без сервера и без установки.
 * Открывается двойным кликом; всё (включая выгрузку .docx) работает в браузере.
 */
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Builder } from "../components/Builder";
import { TEMPLATES } from "../core/templates";

function current(): string {
  const id = location.hash.slice(1);
  return TEMPLATES.some((t) => t.id === id) ? id : "";
}

function App() {
  const [id, setId] = useState(current);
  useEffect(() => {
    const on = () => setId(current());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);

  return (
    <>
      <header className="top">
        <a href="#" className="brand">Конструктор документов РК</a>
        <nav className="tabs">
          {TEMPLATES.map((t) => (
            <a key={t.id} href={`#${t.id}`} aria-current={t.id === id ? "page" : undefined}>{t.title}</a>
          ))}
        </nav>
      </header>
      {id ? (
        <Builder key={id} templateId={id} />
      ) : (
        <main className="catalog">
          <h1>Шаблоны документов</h1>
          <p className="muted">Выберите документ, заполните анкету и скачайте готовый .docx. Работает без интернета.</p>
          <div className="cards">
            {TEMPLATES.map((t) => (
              <a key={t.id} href={`#${t.id}`} className="card">
                <strong>{t.title}</strong>
                <span>{t.description}</span>
              </a>
            ))}
          </div>
        </main>
      )}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
