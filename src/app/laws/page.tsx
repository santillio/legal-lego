import type { Metadata } from "next";
import { Laws } from "@/components/Laws";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = { title: "Нормативная база" };

export default function LawsPage() {
  return (
    <Shell active="laws">
      <Laws />
    </Shell>
  );
}
