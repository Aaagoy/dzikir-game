import { LEVELS } from "@/content/levels";
import type { Level } from "@/content/types";
import { Card } from "@/components/ui/card";
import { levelNodeStates } from "@/lib/game/level-nodes";
import type { PlayerView } from "@/lib/game/player";
import { LevelNode } from "./level-node";

/** Chapter names (PRD §5), shared by the map and /tentang. */
export const CHAPTERS: Record<Level["chapter"], string> = {
  1: "Setelah salat",
  2: "Pagi & petang",
  3: "Harian",
  4: "Seratus kali sehari",
};

type LevelMapProps = { player: PlayerView; onOpenFunfact(levelId: number): void };

/** All levels grouped by chapter, each chapter on its own surface. */
export function LevelMap({ player, onOpenFunfact }: LevelMapProps) {
  const states = levelNodeStates(player);
  const chapters = ([1, 2, 3, 4] as const).map((chapter) => ({
    chapter,
    levels: LEVELS.filter((l) => l.chapter === chapter),
  }));
  return (
    <div className="flex flex-col gap-5">
      {chapters.map(({ chapter, levels }) => (
        <section key={chapter} aria-labelledby={`bab-${chapter}`}>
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
