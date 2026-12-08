import type { Metadata } from "next";
import { GuideList } from "@/components/Guides";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = { title: "Гайды" };

export default function GuidesPage() {
  return (
    <Shell active="guides">
      <GuideList />
    </Shell>
  );
}
