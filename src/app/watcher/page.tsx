import type { Metadata } from "next";
import { Shell } from "@/components/Shell";
import { WatcherAbout } from "@/components/WatcherAbout";

export const metadata: Metadata = { title: "Об Adilet Watcher" };

export default function WatcherPage() {
  return (
    <Shell>
      <WatcherAbout />
    </Shell>
  );
}
