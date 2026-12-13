import "server-only";

import { Timestamp } from "firebase-admin/firestore";

import { type UserDoc } from "@/lib/api/user-doc";

/** Fields of `leaderboard/{uid}` (ARCHITECTURE §5.1). */
export type LeaderboardDoc = {
  nickname: string;
  currentStreak: number;
  bestStreak: number;
  totalReadings: number;
  lastActiveDate: string | null;
  streakSince: string | null;
  updatedAt: Timestamp;
};

/**
 * The `leaderboard/{uid}` document for `user` at `now`, or null when the player must not appear on the leaderboard:
 * a guest, a registered player without a nickname yet, or a player who hides from it. Every leaderboard writer uses
 * this, so the rule lives in one place.
 */
export function leaderboardDocFor(user: UserDoc, now: Date): LeaderboardDoc | null {
  if (user.isAnonymous || !user.nickname || user.hideFromLeaderboard) return null;
  return {
    nickname: user.nickname,
    currentStreak: user.streak.current,
    bestStreak: user.streak.best,
    totalReadings: user.totalReadings,
    lastActiveDate: user.streak.lastActiveDate,
    streakSince: user.streak.since,
    updatedAt: Timestamp.fromDate(now),
  };
}
