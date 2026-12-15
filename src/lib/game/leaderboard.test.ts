import { describe, expect, it } from "vitest";
import { displayLeaderboard, effectiveStreak, toBoardRow, type BoardRow } from "./leaderboard";

const today = "2026-12-14";
const row = (uid: string, over: Partial<BoardRow> = {}): BoardRow => ({
  uid,
  nickname: uid,
  currentStreak: 5,
  bestStreak: 5,
  totalReadings: 100,
  lastActiveDate: today,
  streakSince: "2026-12-10",
  ...over,
});

describe("effectiveStreak", () => {
  it("today and yesterday count as live", () => {
    expect(effectiveStreak({ currentStreak: 4, lastActiveDate: "2026-12-14" }, today)).toBe(4);
    expect(effectiveStreak({ currentStreak: 4, lastActiveDate: "2026-12-13" }, today)).toBe(4);
  });
  it("older or missing activity is 0", () => {
    expect(effectiveStreak({ currentStreak: 4, lastActiveDate: "2026-12-12" }, today)).toBe(0);
    expect(effectiveStreak({ currentStreak: 4, lastActiveDate: null }, today)).toBe(0);
  });
});

describe("displayLeaderboard", () => {
  it("streak last active 2 days ago shows 0 and sorts below live streaks", () => {
    const out = displayLeaderboard(
      [row("stale", { currentStreak: 50, lastActiveDate: "2026-12-12", totalReadings: 9999 }), row("live", { currentStreak: 1 })],
      today,
    );
    expect(out.map((r) => [r.uid, r.shownStreak])).toEqual([["live", 1], ["stale", 0]]);
    expect(out[1].bestStreak).toBe(5);
  });
  it("ties broken by totalReadings then streakSince", () => {
    const out = displayLeaderboard(
      [
        row("c", { totalReadings: 100, streakSince: "2026-12-11" }),
        row("a", { totalReadings: 100, streakSince: "2026-12-09" }),
        row("b", { totalReadings: 200 }),
        row("d", { totalReadings: 100, streakSince: null }),
      ],
      today,
    );
    expect(out.map((r) => r.uid)).toEqual(["b", "a", "c", "d"]);
  });
  it("equal rows share a rank", () => {
    const out = displayLeaderboard([row("b"), row("a"), row("c", { totalReadings: 1 })], today);
    expect(out.map((r) => [r.uid, r.rank])).toEqual([["a", 1], ["b", 1], ["c", 3]]);
  });
});

describe("toBoardRow", () => {
  const doc = {
    nickname: "Zahra",
    currentStreak: 4,
    bestStreak: 9,
    totalReadings: 1200,
    lastActiveDate: "2026-12-14",
    streakSince: "2026-12-11",
    updatedAt: { toDate: () => new Date() },
  };
  it("maps a stored row and drops fields the board does not show", () => {
    expect(toBoardRow("u1", doc)).toEqual({
      uid: "u1",
      nickname: "Zahra",
      currentStreak: 4,
      bestStreak: 9,
      totalReadings: 1200,
      lastActiveDate: "2026-12-14",
      streakSince: "2026-12-11",
    });
  });
  it("keeps null dates", () => {
    expect(toBoardRow("u1", { ...doc, lastActiveDate: null, streakSince: null })).toMatchObject({
      lastActiveDate: null,
      streakSince: null,
    });
  });
  it("rejects a damaged row instead of showing wrong numbers", () => {
    expect(toBoardRow("u1", { ...doc, nickname: "" })).toBeNull();
    expect(toBoardRow("u1", { ...doc, currentStreak: -1 })).toBeNull();
    expect(toBoardRow("u1", { ...doc, totalReadings: 1.5 })).toBeNull();
    expect(toBoardRow("u1", { ...doc, bestStreak: "9" })).toBeNull();
    expect(toBoardRow("u1", { ...doc, lastActiveDate: "kemarin" })).toBeNull();
    expect(toBoardRow("u1", undefined)).toBeNull();
  });
});
