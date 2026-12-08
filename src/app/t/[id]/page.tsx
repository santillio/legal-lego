import { notFound } from "next/navigation";
import { Builder } from "@/components/Builder";
import { TEMPLATES, getTemplate } from "@/core/templates";

export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ id: t.id }));
}

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getTemplate(id)) notFound();
  return <Builder templateId={id} />;
}
