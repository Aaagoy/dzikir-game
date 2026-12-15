import "server-only";

import { type UserDoc } from "@/lib/api/user-doc";

/**
 * Fields of `leaderboard/{uid}` (ARCHITECTURE §5.1). The row is world-readable, so it carries no timestamp: nothing on
 * it may tell the time of day a player finished a level (`/privasi` lists exactly these fields).
 */
export type LeaderboardDoc = {
  nickname: string;
  currentStreak: number;
  bestStreak: number;
  totalReadings: number;
  lastActiveDate: string | null;
  streakSince: string | null;
};

/**
 * The `leaderboard/{uid}` document for `user`, or null when the player must not appear on the leaderboard: a guest, a
 * registered player without a nickname yet, or a player who hides from it. Every writer that builds a whole row uses
 * this, so the rule lives in one place; the daily cron only sets `currentStreak` to 0 on a row that already exists.
 */
export function leaderboardDocFor(user: UserDoc): LeaderboardDoc | null {
  if (user.isAnonymous || !user.nickname || user.hideFromLeaderboard) return null;
  return {
    nickname: user.nickname,
    currentStreak: user.streak.current,
    bestStreak: user.streak.best,
    totalReadings: user.totalReadings,
    lastActiveDate: user.streak.lastActiveDate,
    streakSince: user.streak.since,
  };
}
