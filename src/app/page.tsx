import { Feed } from "@/components/Feed";
import { Shell } from "@/components/Shell";

export default function Home() {
  return (
    <Shell active="news">
      <Feed />
    </Shell>
  );
}
