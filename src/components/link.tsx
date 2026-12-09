"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Ссылки внутри приложения. На сайте — next/link (учитывает basePath),
 * в офлайн-файле — hash-маршруты (#/d/…), потому что file:// не знает путей.
 */
type LinkImpl = (p: { to: string; className?: string; children: ReactNode; "aria-current"?: "page" }) => ReactNode;

type GoImpl = (to: string) => void;
const plain: LinkImpl = ({ to, ...rest }) => <a href={to} {...rest} />;
const Ctx = createContext<LinkImpl>(plain);
const GoCtx = createContext<GoImpl>((to) => { location.href = to; });

export const LinkProvider = ({ impl, go, children }: { impl: LinkImpl; go?: GoImpl; children: ReactNode }) => (
  <Ctx.Provider value={impl}>{go ? <GoCtx.Provider value={go}>{children}</GoCtx.Provider> : children}</Ctx.Provider>
);
/** Переход по адресу приложения из кода (например, поиск с главной открывает каталог). */
export const useGo = () => useContext(GoCtx);

export function AppLink(p: { to: string; className?: string; children: ReactNode; current?: boolean }) {
  const Impl = useContext(Ctx);
  return <Impl to={p.to} className={p.className} aria-current={p.current ? "page" : undefined}>{p.children}</Impl>;
}

export const hashLink: LinkImpl = ({ to, ...rest }) => <a href={to === "/" ? "#/" : `#${to}`} {...rest} />;
export const hashGo: GoImpl = (to) => { location.hash = to === "/" ? "/" : to; };
