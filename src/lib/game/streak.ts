import { addDays } from "@/lib/time/wib";

export type Streak = {
  current: number;
  best: number;
  lastActiveDate: string | null;
  since: string | null;
};

export const EMPTY_STREAK: Streak = { current: 0, best: 0, lastActiveDate: null, since: null };

/** Streak after completing a level on `today` (WIB date). Pure; does not mutate `prev`. */
export function nextStreak(prev: Streak, today: string): Streak {
  if (prev.lastActiveDate === today) return { ...prev };
  if (prev.lastActiveDate === addDays(today, -1)) {
    const current = prev.current + 1;
    return { current, best: Math.max(prev.best, current), since: prev.since ?? today, lastActiveDate: today };
  }
  return { current: 1, best: Math.max(prev.best, 1), since: today, lastActiveDate: today };
}

/** Streak to show: a broken streak (last active before yesterday) counts as 0. */
export function displayStreak(s: Streak, today: string): number {
  return s.lastActiveDate === today || s.lastActiveDate === addDays(today, -1) ? s.current : 0;
}

/** True when the streak is alive but today has no completed level yet. */
export function streakAtRisk(s: Streak, today: string): boolean {
  return s.lastActiveDate === addDays(today, -1) && s.current > 0;
}
