import { getLevel } from "@/content/levels";

export const TRIAL_MAX_LEVEL = 3;

export type StartCheck = "ok" | "TRIAL_LIMIT" | "LEVEL_LOCKED" | "NOT_FOUND";

export function isUnlocked(levelId: number, completedIds: readonly number[]): boolean {
  return levelId === 1 || completedIds.includes(levelId - 1);
}

export function canStartLevel(levelId: number, completedIds: readonly number[], isGuest: boolean): StartCheck {
  if (!getLevel(levelId)) return "NOT_FOUND";
  if (isGuest && levelId > TRIAL_MAX_LEVEL) return "TRIAL_LIMIT";
  if (!isUnlocked(levelId, completedIds)) return "LEVEL_LOCKED";
  return "ok";
}
