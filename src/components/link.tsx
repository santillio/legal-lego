"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Ссылки внутри приложения. На сайте — next/link (учитывает basePath),
 * в офлайн-файле — hash-маршруты (#/d/…), потому что file:// не знает путей.
 */
type LinkImpl = (p: { to: string; className?: string; children: ReactNode; "aria-current"?: "page" }) => ReactNode;

const plain: LinkImpl = ({ to, ...rest }) => <a href={to} {...rest} />;
const Ctx = createContext<LinkImpl>(plain);

export const LinkProvider = ({ impl, children }: { impl: LinkImpl; children: ReactNode }) => <Ctx.Provider value={impl}>{children}</Ctx.Provider>;

export function AppLink(p: { to: string; className?: string; children: ReactNode; current?: boolean }) {
  const Impl = useContext(Ctx);
  return <Impl to={p.to} className={p.className} aria-current={p.current ? "page" : undefined}>{p.children}</Impl>;
}

export const hashLink: LinkImpl = ({ to, ...rest }) => <a href={to === "/" ? "#/" : `#${to}`} {...rest} />;
