import type { Metadata } from "next";
import { HUD } from "@/components/game/hud";
import { SiteNav } from "@/components/game/site-nav";
import { LeaderboardScreen } from "./leaderboard-screen";

export const metadata: Metadata = { title: "Leaderboard | Jariyah" };

export default function LeaderboardPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-app flex-col">
      <HUD title="Leaderboard" backHref="/main" nav={<SiteNav current="leaderboard" />} />
      <div className="mx-auto flex w-full max-w-read flex-1 flex-col gap-4 px-4 pt-2 pb-10 lg:pt-4">
        <p className="px-1 text-sm leading-relaxed text-ink">
          Diurutkan dari streak terpanjang, yaitu hari berturut-turut berdzikir. Kalau streak sama, yang total
          bacaannya lebih banyak ada di atas, lalu yang lebih dulu mencapai streak itu.
        </p>
        <LeaderboardScreen />
      </div>
    </main>
  );
}
