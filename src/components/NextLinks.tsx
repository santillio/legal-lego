"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { LinkProvider } from "./link";

export function NextLinks({ children }: { children: ReactNode }) {
  return <LinkProvider impl={({ to, ...rest }) => <Link href={to} {...rest} />}>{children}</LinkProvider>;
}
