import type { Metadata } from "next";
import { Review } from "@/components/Review";

// Внутренняя страница юриста: в меню и в офлайн-файле её нет, поисковикам не показывается.
export const metadata: Metadata = { title: "Сверка норм", robots: { index: false, follow: false } };

export default function ReviewPage() {
  return <Review />;
}
