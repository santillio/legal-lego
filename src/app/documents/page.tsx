import type { Metadata } from "next";
import { Catalog } from "@/components/Catalog";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = { title: "Документы" };

export default function DocumentsPage() {
  return (
    <Shell active="docs">
      <Catalog />
    </Shell>
  );
}
