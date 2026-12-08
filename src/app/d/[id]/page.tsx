import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocView } from "@/components/DocView";
import { Shell } from "@/components/Shell";
import { DOCS, getDoc } from "@/core/catalog";

export function generateStaticParams() {
  return DOCS.map((d) => ({ id: d.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const d = getDoc((await params).id);
  return d ? { title: d.title } : {};
}

export default async function DocPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getDoc(id)) notFound();
  return (
    <Shell active="docs">
      <DocView id={id} />
    </Shell>
  );
}
