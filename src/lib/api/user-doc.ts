import "server-only";

import { Timestamp } from "firebase-admin/firestore";

import { EMPTY_STREAK, type Streak } from "@/lib/game/streak";

export type ThemeChoice = "auto" | "fajar" | "malam" | "arcade";

export type LevelProgress = {
  firstCompletedAt: Timestamp;
  lastCompletedAt: Timestamp;
  timesCompleted: number;
};

export type ActiveRun = { runId: string; levelId: number; startedAt: Timestamp };

/** `users/{uid}` document (ARCHITECTURE §5.1). `levels` is keyed by the level id as a string. */
export type UserDoc = {
  isAnonymous: boolean;
  nickname: string | null;
  nicknameLower: string | null;
  nicknameChangedAt: Timestamp | null;
  avatar: string | null;
  avatarChangedAt: Timestamp | null;
  theme: ThemeChoice;
  hideFromLeaderboard: boolean;
  levels: Record<string, LevelProgress>;
  totalReadings: number;
  streak: Streak;
  activeRun: ActiveRun | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export function newUserDoc(isGuest: boolean, now: Date): UserDoc {
  const ts = Timestamp.fromDate(now);
  return {
    isAnonymous: isGuest,
    nickname: null,
    nicknameLower: null,
    nicknameChangedAt: null,
    avatar: null,
    avatarChangedAt: null,
    theme: "auto",
    hideFromLeaderboard: false,
    levels: {},
    totalReadings: 0,
    streak: { ...EMPTY_STREAK },
    activeRun: null,
    createdAt: ts,
    updatedAt: ts,
  };
}

export function completedLevelIds(levels: UserDoc["levels"]): number[] {
  return Object.keys(levels).map(Number);
}
