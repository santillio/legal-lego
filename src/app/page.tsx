import { Catalog } from "@/components/Catalog";
import { Shell } from "@/components/Shell";

export default function Home() {
  return (
    <Shell active="docs">
      <Catalog />
    </Shell>
  );
}
