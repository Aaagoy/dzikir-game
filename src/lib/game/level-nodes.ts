import { LEVELS } from "@/content/levels";
import type { Level } from "@/content/types";
import type { PlayerView } from "./player";
import { isUnlocked, TRIAL_MAX_LEVEL } from "./unlock";

export type LevelNodeState = "locked" | "trial-locked" | "open" | "completed" | "current";

/**
 * State of every level on the map for this player. "current" is the lowest level the player may start and has not
 * completed; trial-locked (a guest past the trial) wins over locked. The server checks all of this again on start.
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
