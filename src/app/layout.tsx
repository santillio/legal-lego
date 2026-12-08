import type { Metadata, Viewport } from "next";
import { NextLinks } from "@/components/NextLinks";
import { themeBootScript } from "@/components/ThemeToggle";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Legal Lego — юридические документы по праву РК", template: "%s — Legal Lego" },
  description: "136 юридических документов по праву Республики Казахстан: адресат, нормы, реквизиты, сроки и конструкторы с выгрузкой .docx.",
};

export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f6f4ef" }, { media: "(prefers-color-scheme: dark)", color: "#0e1116" }] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>
        <NextLinks>{children}</NextLinks>
      </body>
    </html>
  );
}
