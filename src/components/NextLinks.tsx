"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { LinkProvider } from "./link";

export function NextLinks({ children }: { children: ReactNode }) {
  const router = useRouter();
  return <LinkProvider impl={({ to, ...rest }) => <Link href={to} {...rest} />} go={(to) => router.push(to)}>{children}</LinkProvider>;
}
