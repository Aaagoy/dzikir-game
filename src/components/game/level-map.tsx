import { Lock, Play } from "lucide-react";
import Link from "next/link";
import { CHAPTERS, LEVELS } from "@/content/levels";
import type { Level } from "@/content/types";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { levelNodeStates } from "@/lib/game/level-nodes";
import type { PlayerView } from "@/lib/game/player";
import { LevelNode } from "./level-node";
import { TrialGate } from "./trial-gate";

type LevelMapProps = { player: PlayerView; onOpenFunfact(levelId: number): void };

/**
 * All levels grouped by chapter, each chapter on its own surface, under one card that leads to the next level to play.
 * Levels a guest may not play yet are listed by title only, with one "Daftar" link per chapter instead of a lock and a
 * link on every row.
 */
export function LevelMap({ player, onOpenFunfact }: LevelMapProps) {
  const states = levelNodeStates(player);
  const current = LEVELS.find((l) => states.get(l.id) === "current");
  const trialDone = !current && LEVELS.some((l) => states.get(l.id) === "trial-locked");
  const chapters = ([1, 2, 3, 4] as const).map((chapter) => {
    const levels = LEVELS.filter((l) => l.chapter === chapter);
    return {
      chapter,
      playable: levels.filter((l) => states.get(l.id) !== "trial-locked"),
      trialLocked: levels.filter((l) => states.get(l.id) === "trial-locked"),
    };
  });
  return (
    <div className="flex flex-col gap-5">
      {current ? (
        <NextLevelCard level={current} fresh={player.completedIds.length === 0} />
      ) : (
        trialDone && <TrialGate variant="trial-done" />
      )}
      {/* Two newspaper columns from `md`: chapters flow down, then across (Bab 1–2, then 3–4), with no gap under a short one. */}
      <div className="flex flex-col gap-5 md:block md:columns-2 md:gap-5">
        {chapters.map(({ chapter, playable, trialLocked }) => (
          <section key={chapter} aria-labelledby={`bab-${chapter}`} className="md:mb-5 md:break-inside-avoid">
            <Card className="flex flex-col gap-2 p-3">
              <h2 id={`bab-${chapter}`} className="px-2 pt-1 text-base font-bold theme-arcade:font-pixel theme-arcade:text-sm">
                {`Bab ${chapter} · ${CHAPTERS[chapter]}`}
              </h2>
              {playable.length > 0 && (
                <ol className="flex flex-col">
                  {playable.map((level) => (
                    <LevelNode key={level.id} level={level} state={states.get(level.id) ?? "locked"} onOpenFunfact={onOpenFunfact} />
                  ))}
                </ol>
              )}
              {trialLocked.length > 0 && <TrialLockedLevels levels={trialLocked} more={playable.length > 0} />}
            </Card>
          </section>
        ))}
      </div>
    </div>
  );
}

/** The level to play next, one tap from the map: "Mulai dari sini" before the first finish, "Lanjut main" after. */
function NextLevelCard({ level, fresh }: { level: Level; fresh: boolean }) {
  const label = `Lv ${level.id} · ${level.title}`;
  return (
    <Card highlighted className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-6">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-lg font-bold text-balance theme-arcade:font-pixel theme-arcade:text-base">
          {fresh ? "Mulai dari sini" : "Lanjut main"}
        </h2>
        <p className="text-base">{label}</p>
      </div>
      <Link href={`/main/${level.id}`} aria-label={`Main ${label}`} className={buttonClasses("primary", "md:shrink-0 md:px-8")}>
        <Play aria-hidden="true" className="size-5" />
        Main
      </Link>
    </Card>
  );
}

/** A guest's levels past the trial in one chapter: titles to look forward to, and a single way to open them. */
function TrialLockedLevels({ levels, more }: { levels: Level[]; more: boolean }) {
  return (
    <div className="flex flex-col gap-3 px-2 pt-1 pb-2">
      <ul className="flex flex-col gap-1.5">
        {levels.map((level) => (
          <li key={level.id} className="text-sm text-ink-muted">{`Lv ${level.id} · ${level.title}`}</li>
        ))}
      </ul>
      {/* Wraps on a very narrow phone instead of pushing the icon out of the button. */}
      <Link href="/daftar" className={buttonClasses("secondary", "text-center whitespace-normal sm:self-start")}>
        <Lock aria-hidden="true" className="size-5 shrink-0" />
        {`Daftar, buka ${levels.length} level${more ? " lagi" : " ini"}`}
      </Link>
    </div>
  );
}
