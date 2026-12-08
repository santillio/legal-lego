import { notFound } from "next/navigation";
import { DocView } from "@/components/DocView";
import { Shell } from "@/components/Shell";
import { docByTemplate } from "@/core/catalog";
import { TEMPLATES } from "@/core/templates";

// Старые адреса /t/<шаблон> ведут на ту же страницу документа, что и /d/<документ>.
export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ id: t.id }));
}

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const d = docByTemplate((await params).id);
  if (!d) notFound();
  return (
    <Shell active="docs">
      <DocView id={d.id} />
    </Shell>
  );
}
