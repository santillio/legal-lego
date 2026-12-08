import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideView } from "@/components/Guides";
import { Shell } from "@/components/Shell";
import { GUIDES, getGuide } from "@/core/guides";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const g = getGuide((await params).id);
  return g ? { title: g.title } : {};
}

export default async function GuidePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getGuide(id)) notFound();
  return (
    <Shell active="guides">
      <GuideView id={id} />
    </Shell>
  );
}
