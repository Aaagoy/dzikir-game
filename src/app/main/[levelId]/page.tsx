import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getLevel, LEVELS } from "@/content/levels";
import { parseLevelId } from "@/lib/game/level-id";
import { PlayScreen } from "./play-screen";

// Every level is prerendered; any other id reaches the page at request time and gets notFound().
export function generateStaticParams() {
  return LEVELS.map((level) => ({ levelId: String(level.id) }));
}

export async function generateMetadata({ params }: PageProps<"/main/[levelId]">): Promise<Metadata> {
  const id = parseLevelId((await params).levelId);
  const level = id === null ? undefined : getLevel(id);
  return { title: level ? `Lv ${level.id} · ${level.title} | Jariyah` : "Level tidak ada | Jariyah" };
}

/**
 * Play screen of one level. The param is read inside <Suspense> so every level link shares one prefetched shell
 * (Partial Prefetching). The id is checked here; the server checks again whether the player may start it.
 */
export default function PlayPage({ params }: PageProps<"/main/[levelId]">) {
  return (
    <Suspense fallback={<PlayFallback />}>
      <LevelPlay params={params} />
    </Suspense>
  );
}

async function LevelPlay({ params }: { params: PageProps<"/main/[levelId]">["params"] }) {
  const id = parseLevelId((await params).levelId);
  if (id === null) notFound();
  return <PlayScreen key={id} levelId={id} />;
}

function PlayFallback() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col items-center justify-center px-4">
      <p role="status" className="text-base text-ink-muted">
        Memuat level…
      </p>
    </main>
  );
}
