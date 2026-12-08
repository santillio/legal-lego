import Link from "next/link";
import { TEMPLATES } from "@/core/templates";

export default function Home() {
  const byCat = TEMPLATES.reduce<Record<string, typeof TEMPLATES>>((acc, t) => {
    (acc[t.category] ??= []).push(t);
    return acc;
  }, {});
  return (
    <main className="catalog">
      <h1>Шаблоны документов</h1>
      <p className="muted">Выберите документ, заполните анкету и скачайте готовый .docx. Ссылки на нормы показывают статус сверки.</p>
      {Object.entries(byCat).map(([cat, list]) => (
        <section key={cat}>
          <h2>{cat}</h2>
          <div className="cards">
            {list.map((t) => (
              <Link key={t.id} href={`/t/${t.id}`} className="card">
                <strong>{t.title}</strong>
                <span>{t.description}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
