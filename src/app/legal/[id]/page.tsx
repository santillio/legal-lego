import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalView } from "@/components/Legal";
import { Shell } from "@/components/Shell";
import { LEGAL_PAGES, getLegal } from "@/core/legal";

export function generateStaticParams() {
  return LEGAL_PAGES.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = getLegal((await params).id);
  return p ? { title: p.title } : {};
}

export default async function LegalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getLegal(id)) notFound();
  return (
    <Shell>
      <LegalView id={id} />
    </Shell>
  );
}
