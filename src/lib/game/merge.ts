import { addDays } from "@/lib/time/wib";
import { type Streak } from "./streak";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** Merges two streaks, each a range of consecutive days [since, lastActiveDate]. Pure. */
export function mergeStreak(a: Streak, b: Streak): Streak {
  const best0 = Math.max(a.best, b.best);
  if (a.lastActiveDate === null || a.since === null) return { ...b, best: best0 };
  if (b.lastActiveDate === null || b.since === null) return { ...a, best: best0 };

  const [older, newer] = a.lastActiveDate <= b.lastActiveDate ? [a, b] : [b, a];
  const best = Math.max(a.best, b.best);
  // Both ranges are non-null here (checked above).
  const olderLast = older.lastActiveDate as string;
  const newerLast = newer.lastActiveDate as string;
  const newerSince = newer.since as string;
  const olderSince = older.since as string;

  if (newerSince <= addDays(olderLast, 1)) {
    const since = olderSince < newerSince ? olderSince : newerSince;
    const current = daysBetween(since, newerLast) + 1;
    return { current, best: Math.max(best, current), lastActiveDate: newerLast, since };
  }
  return { current: newer.current, best: Math.max(best, newer.current), lastActiveDate: newerLast, since: newerSince };
}

export type MergeLevel = { firstCompletedAt: Date; lastCompletedAt: Date; timesCompleted: number };

export type MergeInput = {
  levels: Record<string, MergeLevel>;
  totalReadings: number;
  streak: Streak;
};

/** Merges a guest's progress into the target account's progress. Pure; does not mutate inputs. */
export function mergeProgress(target: MergeInput, guest: MergeInput): MergeInput {
  const levels: Record<string, MergeLevel> = {};
  for (const [id, l] of Object.entries(target.levels)) levels[id] = { ...l };
  for (const [id, g] of Object.entries(guest.levels)) {
    const t = levels[id];
    levels[id] = t
      ? {
          timesCompleted: t.timesCompleted + g.timesCompleted,
          firstCompletedAt: g.firstCompletedAt < t.firstCompletedAt ? g.firstCompletedAt : t.firstCompletedAt,
          lastCompletedAt: g.lastCompletedAt > t.lastCompletedAt ? g.lastCompletedAt : t.lastCompletedAt,
        }
      : { ...g };
  }
  return {
    levels,
    totalReadings: target.totalReadings + guest.totalReadings,
    streak: mergeStreak(target.streak, guest.streak),
  };
}
