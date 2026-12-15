import { CHAPTERS, LEVELS } from "@/content/levels";
import { Card } from "@/components/ui/card";
import { levelNodeStates } from "@/lib/game/level-nodes";
import type { PlayerView } from "@/lib/game/player";
import { LevelNode } from "./level-node";

type LevelMapProps = { player: PlayerView; onOpenFunfact(levelId: number): void };

/** All levels grouped by chapter, each chapter on its own surface. */
export function LevelMap({ player, onOpenFunfact }: LevelMapProps) {
  const states = levelNodeStates(player);
  const chapters = ([1, 2, 3, 4] as const).map((chapter) => ({
    chapter,
    levels: LEVELS.filter((l) => l.chapter === chapter),
  }));
  return (
    // Two newspaper columns from `md`: chapters flow down, then across (Bab 1–2, then 3–4), with no gap under a short one.
    <div className="flex flex-col gap-5 md:block md:columns-2 md:gap-5">
      {chapters.map(({ chapter, levels }) => (
        <section key={chapter} aria-labelledby={`bab-${chapter}`} className="md:mb-5 md:break-inside-avoid">
          <Card className="flex flex-col gap-2 p-3">
            <h2 id={`bab-${chapter}`} className="px-2 pt-1 text-base font-bold theme-arcade:font-pixel theme-arcade:text-sm">
              {`Bab ${chapter} · ${CHAPTERS[chapter]}`}
            </h2>
            <ol className="flex flex-col">
              {levels.map((level) => (
                <LevelNode key={level.id} level={level} state={states.get(level.id) ?? "locked"} onOpenFunfact={onOpenFunfact} />
              ))}
            </ol>
          </Card>
        </section>
      ))}
    </div>
  );
}
