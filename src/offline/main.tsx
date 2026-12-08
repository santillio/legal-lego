/**
 * Офлайн-версия: один HTML-файл без сервера и без установки.
 * Открывается двойным кликом; всё (включая выгрузку .docx) работает в браузере.
 * Маршруты: #/legal/<id> — правовые страницы, #/ — каталог, #/d/<id> — документ, #/guides и #/g/<id> — гайды, #/laws — нормативная база.
 */
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Catalog } from "../components/Catalog";
import { DocView } from "../components/DocView";
import { GuideList, GuideView } from "../components/Guides";
import { Laws } from "../components/Laws";
import { LegalView } from "../components/Legal";
import { getLegal } from "../core/legal";
import { LinkProvider, hashLink } from "../components/link";
import { Shell } from "../components/Shell";
import { getDoc } from "../core/catalog";
import { getGuide } from "../core/guides";

type Route = { page: "home" } | { page: "laws" } | { page: "guides" } | { page: "doc"; id: string } | { page: "guide"; id: string } | { page: "legal"; id: string };

function parse(): Route {
  const h = location.hash.replace(/^#\/?/, "");
  if (h === "laws") return { page: "laws" };
  if (h === "guides") return { page: "guides" };
  const g = h.match(/^g\/(.+)$/);
  if (g && getGuide(g[1])) return { page: "guide", id: g[1] };
  const lg = h.match(/^legal\/(.+)$/);
  if (lg && getLegal(lg[1])) return { page: "legal", id: lg[1] };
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
      <Shell active={route.page === "laws" ? "laws" : route.page === "guides" || route.page === "guide" ? "guides" : route.page === "legal" ? undefined : "docs"}>
        {route.page === "laws" ? <Laws />
          : route.page === "guides" ? <GuideList />
          : route.page === "guide" ? <GuideView key={route.id} id={route.id} />
          : route.page === "legal" ? <LegalView key={route.id} id={route.id} />
          : route.page === "doc" ? <DocView key={route.id} id={route.id} />
          : <Catalog />}
      </Shell>
    </LinkProvider>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
