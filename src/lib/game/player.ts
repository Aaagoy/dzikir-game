import { EMPTY_STREAK, type Streak } from "./streak";

export type PlayerView = {
  completedIds: number[];
  streak: Streak;
  totalReadings: number;
  isGuest: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonNegativeInt(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

function dateOrNull(value: unknown): string | null {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function toStreak(value: unknown): Streak {
  if (!isRecord(value)) return EMPTY_STREAK;
  const current = nonNegativeInt(value.current);
  const best = nonNegativeInt(value.best);
  if (current === null || best === null) return EMPTY_STREAK;
  return { current, best, lastActiveDate: dateOrNull(value.lastActiveDate), since: dateOrNull(value.since) };
}

/** Maps a raw `users/{uid}` document (or nothing, for a brand-new guest) to what the UI needs. */
export function toPlayerView(doc: Record<string, unknown> | undefined, isGuest: boolean): PlayerView {
  const levels = doc && isRecord(doc.levels) ? doc.levels : {};
  const completedIds = Object.keys(levels)
    .filter((key) => /^\d+$/.test(key))
    .map(Number)
    .sort((a, b) => a - b);
  return {
    completedIds,
    streak: toStreak(doc?.streak),
    totalReadings: nonNegativeInt(doc?.totalReadings) ?? 0,
    isGuest,
  };
}
