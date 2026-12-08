/**
 * Офлайн-версия: один HTML-файл без сервера и без установки.
 * Открывается двойным кликом; всё (включая выгрузку .docx) работает в браузере.
 * Маршруты: #/ — каталог, #/d/<id> — документ, #/laws — нормативная база.
 */
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Catalog } from "../components/Catalog";
import { DocView } from "../components/DocView";
import { Laws } from "../components/Laws";
import { LinkProvider, hashLink } from "../components/link";
import { Shell } from "../components/Shell";
import { getDoc } from "../core/catalog";

type Route = { page: "home" } | { page: "laws" } | { page: "doc"; id: string };

function parse(): Route {
  const h = location.hash.replace(/^#\/?/, "");
  if (h === "laws") return { page: "laws" };
  const m = h.match(/^d\/(.+)$/);
  if (m && getDoc(m[1])) return { page: "doc", id: m[1] };
  return { page: "home" };
}

function App() {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const on = () => {
      setRoute(parse());
      scrollTo(0, 0);
    };
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);

  return (
    <LinkProvider impl={hashLink}>
      <Shell active={route.page === "laws" ? "laws" : "docs"}>
        {route.page === "laws" ? <Laws /> : route.page === "doc" ? <DocView key={route.id} id={route.id} /> : <Catalog />}
      </Shell>
    </LinkProvider>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
