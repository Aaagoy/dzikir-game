import { describe, expect, it } from "vitest";
import { mergeProgress, mergeStreak, type MergeInput } from "./merge";
import { EMPTY_STREAK, type Streak } from "./streak";

const s = (current: number, best: number, lastActiveDate: string, since: string): Streak => ({
  current,
  best,
  lastActiveDate,
  since,
});

describe("mergeStreak", () => {
  it("30-day streak ending yesterday + guest today = 31", () => {
    const account = s(30, 30, "2026-12-13", "2026-11-14");
    const guest = s(1, 1, "2026-12-14", "2026-12-14");
    expect(mergeStreak(account, guest)).toEqual(s(31, 31, "2026-12-14", "2026-11-14"));
    expect(mergeStreak(guest, account)).toEqual(s(31, 31, "2026-12-14", "2026-11-14"));
  });
  it("account last active 3 days ago + guest today = 1, best stays 30", () => {
    const account = s(30, 30, "2026-12-11", "2026-11-12");
    const guest = s(1, 1, "2026-12-14", "2026-12-14");
    expect(mergeStreak(account, guest)).toEqual(s(1, 30, "2026-12-14", "2026-12-14"));
  });
  it("overlapping ranges keep the earliest since", () => {
    const a = s(5, 5, "2026-12-14", "2026-12-10");
    const b = s(3, 3, "2026-12-14", "2026-12-12");
    expect(mergeStreak(a, b)).toEqual(s(5, 5, "2026-12-14", "2026-12-10"));
    const c = s(4, 4, "2026-12-12", "2026-12-09");
    const d = s(3, 3, "2026-12-14", "2026-12-12");
    expect(mergeStreak(c, d)).toEqual(s(6, 6, "2026-12-14", "2026-12-09"));
  });
  it("empty side returns the other", () => {
    const a = s(3, 7, "2026-12-14", "2026-12-12");
    expect(mergeStreak(EMPTY_STREAK, a)).toEqual(a);
    expect(mergeStreak(a, EMPTY_STREAK)).toEqual(a);
    expect(mergeStreak(EMPTY_STREAK, EMPTY_STREAK)).toEqual(EMPTY_STREAK);
  });
  it("empty side still keeps the higher best", () => {
    const a = s(1, 4, "2026-12-14", "2026-12-14");
    const withBest = { ...EMPTY_STREAK, best: 9 };
    expect(mergeStreak(withBest, a)).toEqual({ ...a, best: 9 });
    expect(mergeStreak(a, withBest)).toEqual({ ...a, best: 9 });
  });
  it("takes the highest best even when ranges are disjoint", () => {
    const a = s(2, 40, "2026-11-01", "2026-10-31");
    const b = s(1, 1, "2026-12-14", "2026-12-14");
    expect(mergeStreak(a, b)).toEqual(s(1, 40, "2026-12-14", "2026-12-14"));
  });
});

describe("mergeProgress", () => {
  it("mergeProgress sums totals and timesCompleted, keeps earliest firstCompletedAt", () => {
    const target: MergeInput = {
      levels: {
        l1: { firstCompletedAt: new Date("2026-12-05T00:00:00Z"), lastCompletedAt: new Date("2026-12-10T00:00:00Z"), timesCompleted: 2 },
      },
      totalReadings: 100,
      streak: s(2, 2, "2026-12-13", "2026-12-12"),
    };
    const guest: MergeInput = {
      levels: {
        l1: { firstCompletedAt: new Date("2026-12-01T00:00:00Z"), lastCompletedAt: new Date("2026-12-14T00:00:00Z"), timesCompleted: 1 },
        l2: { firstCompletedAt: new Date("2026-12-02T00:00:00Z"), lastCompletedAt: new Date("2026-12-02T00:00:00Z"), timesCompleted: 1 },
      },
      totalReadings: 33,
      streak: s(1, 1, "2026-12-14", "2026-12-14"),
    };
    const merged = mergeProgress(target, guest);
    expect(merged.totalReadings).toBe(133);
    expect(merged.levels.l1).toEqual({
      firstCompletedAt: new Date("2026-12-01T00:00:00Z"),
      lastCompletedAt: new Date("2026-12-14T00:00:00Z"),
      timesCompleted: 3,
    });
    expect(merged.levels.l2.timesCompleted).toBe(1);
    expect(merged.streak).toEqual(s(3, 3, "2026-12-14", "2026-12-12"));
    expect(target.totalReadings).toBe(100);
  });
});
