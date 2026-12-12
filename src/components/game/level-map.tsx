import { LEVELS } from "@/content/levels";
import type { Level } from "@/content/types";
import { Card } from "@/components/ui/card";
import type { PlayerView } from "@/lib/game/player";
import { isUnlocked, TRIAL_MAX_LEVEL } from "@/lib/game/unlock";
import { LevelNode, type LevelNodeState } from "./level-node";

const CHAPTERS: Record<Level["chapter"], string> = {
  1: "Setelah salat",
  2: "Pagi & petang",
  3: "Harian",
  4: "Seratus kali sehari",
};

/**
 * State of every level for this player. "current" is the lowest level the player may start and has not completed;
 * trial-locked (a guest past the trial) wins over locked. The server checks all of this again on start.
 */
export function levelNodeStates(player: PlayerView, levels: readonly Level[] = LEVELS): Map<number, LevelNodeState> {
  const states = new Map<number, LevelNodeState>();
  let currentTaken = false;
  for (const level of [...levels].sort((a, b) => a.id - b.id)) {
    let state: LevelNodeState;
    if (player.completedIds.includes(level.id)) state = "completed";
    else if (player.isGuest && level.id > TRIAL_MAX_LEVEL) state = "trial-locked";
    else if (!isUnlocked(level.id, player.completedIds)) state = "locked";
    else if (!currentTaken) {
      state = "current";
      currentTaken = true;
    } else state = "open";
    states.set(level.id, state);
  }
  return states;
}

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
