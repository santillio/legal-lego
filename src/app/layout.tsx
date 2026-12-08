import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Конструктор документов РК",
  description: "Юридические документы по праву Республики Казахстан: анкета, готовый текст, ссылки на действующие нормы.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <header className="top">
          <a href="/" className="brand">Конструктор документов РК</a>
          <span className="muted">MVP · право Республики Казахстан</span>
        </header>
        {children}
      </body>
    </html>
  );
}
