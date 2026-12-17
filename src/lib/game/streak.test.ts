import { describe, expect, it } from "vitest";
import { EMPTY_STREAK, badgeStreak, displayStreak, nextStreak, streakAtRisk, type Streak } from "./streak";

const TODAY = "2026-12-13";

describe("nextStreak", () => {
  it("starts a streak from empty", () => {
    expect(nextStreak(EMPTY_STREAK, TODAY)).toEqual({ current: 1, best: 1, since: TODAY, lastActiveDate: TODAY });
  });
  it("is unchanged on the same day", () => {
    const s: Streak = { current: 4, best: 6, since: "2026-12-10", lastActiveDate: TODAY };
    expect(nextStreak(s, TODAY)).toEqual(s);
  });
  it("increments when last active yesterday and keeps since", () => {
    const s: Streak = { current: 4, best: 4, since: "2026-12-09", lastActiveDate: "2026-12-12" };
    expect(nextStreak(s, TODAY)).toEqual({ current: 5, best: 5, since: "2026-12-09", lastActiveDate: TODAY });
  });
  it("resets after a gap but keeps best", () => {
    const s: Streak = { current: 4, best: 4, since: "2026-12-08", lastActiveDate: "2026-12-11" };
    expect(nextStreak(s, TODAY)).toEqual({ current: 1, best: 4, since: TODAY, lastActiveDate: TODAY });
  });
  it("does not mutate the input", () => {
    const s: Streak = { current: 1, best: 1, since: "2026-12-12", lastActiveDate: "2026-12-12" };
    nextStreak(s, TODAY);
    expect(s.current).toBe(1);
  });
});

describe("displayStreak", () => {
  const s: Streak = { current: 5, best: 5, since: "2026-12-08", lastActiveDate: "2026-12-11" };
  it("is 0 when last active 2 days ago", () => {
    expect(displayStreak(s, TODAY)).toBe(0);
  });
  it("shows current when last active yesterday or today", () => {
    expect(displayStreak({ ...s, lastActiveDate: "2026-12-12" }, TODAY)).toBe(5);
    expect(displayStreak({ ...s, lastActiveDate: TODAY }, TODAY)).toBe(5);
  });
  it("is 0 for an empty streak", () => {
    expect(displayStreak(EMPTY_STREAK, TODAY)).toBe(0);
  });
});

describe("streakAtRisk", () => {
  it("is true when last active yesterday", () => {
    expect(streakAtRisk({ current: 3, best: 3, since: "2026-12-10", lastActiveDate: "2026-12-12" }, TODAY)).toBe(true);
  });
  it("is false when already active today or broken", () => {
    expect(streakAtRisk({ current: 3, best: 3, since: "2026-12-11", lastActiveDate: TODAY }, TODAY)).toBe(false);
    expect(streakAtRisk({ current: 3, best: 3, since: "2026-12-09", lastActiveDate: "2026-12-11" }, TODAY)).toBe(false);
    expect(streakAtRisk(EMPTY_STREAK, TODAY)).toBe(false);
  });
});

describe("badgeStreak", () => {
  it("shows no badge before the first finished level", () => {
    expect(badgeStreak(EMPTY_STREAK, "2026-12-13")).toBeUndefined();
  });

  it("shows the current streak once there is one", () => {
    const s: Streak = { current: 3, best: 3, lastActiveDate: "2026-12-13", since: "2026-12-11" };
    expect(badgeStreak(s, "2026-12-13")).toBe(3);
  });

  it("shows 0 for a streak that broke: the player has seen it grow before", () => {
    const s: Streak = { current: 3, best: 5, lastActiveDate: "2026-12-10", since: "2026-12-08" };
    expect(badgeStreak(s, "2026-12-13")).toBe(0);
  });
});
