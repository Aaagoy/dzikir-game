import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  getDocs: vi.fn(),
  calls: [] as unknown[][],
}));

vi.mock("./firestore", () => ({ getDb: () => "db" }));
vi.mock("firebase/firestore", () => ({
  collection: (...args: unknown[]) => ({ collection: args }),
  orderBy: (field: string, dir: string) => ({ orderBy: [field, dir] }),
  limit: (n: number) => ({ limit: n }),
  query: (...args: unknown[]) => {
    fake.calls.push(args);
    return { query: args };
  },
  getDocs: fake.getDocs,
}));

import { LEADERBOARD_CACHE_MS, clearLeaderboardCache, loadLeaderboard } from "./leaderboard-query";

const stored = (id: string, data: Record<string, unknown>) => ({ id, data: () => data });
const zahra = {
  nickname: "Zahra",
  currentStreak: 4,
  bestStreak: 4,
  totalReadings: 120,
  lastActiveDate: "2026-12-14",
  streakSince: "2026-12-11",
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-14T03:00:00Z"));
  clearLeaderboardCache();
  fake.getDocs.mockReset();
  fake.calls = [];
  fake.getDocs.mockResolvedValue({ docs: [stored("u1", zahra), stored("bad", { nickname: 3 })] });
});

afterEach(() => vi.useRealTimers());

describe("loadLeaderboard", () => {
  it("queries the top 50 in the indexed order and skips damaged rows", async () => {
    const rows = await loadLeaderboard();
    expect(fake.calls[0]).toEqual([
      { collection: ["db", "leaderboard"] },
      { orderBy: ["currentStreak", "desc"] },
      { orderBy: ["totalReadings", "desc"] },
      { orderBy: ["streakSince", "asc"] },
      { limit: 50 },
    ]);
    expect(rows.map((r) => r.uid)).toEqual(["u1"]);
  });

  it("reuses the result for 60 s, then reads again", async () => {
    await loadLeaderboard();
    vi.setSystemTime(Date.now() + LEADERBOARD_CACHE_MS - 1);
    await loadLeaderboard();
    expect(fake.getDocs).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + 1);
    await loadLeaderboard();
    expect(fake.getDocs).toHaveBeenCalledTimes(2);
  });

  it("shares a read already in flight", async () => {
    await Promise.all([loadLeaderboard(), loadLeaderboard()]);
    expect(fake.getDocs).toHaveBeenCalledTimes(1);
  });

  it("reads again after the cache is cleared, and a read in flight during the clear is not kept", async () => {
    await loadLeaderboard();
    clearLeaderboardCache();
    await loadLeaderboard();
    expect(fake.getDocs).toHaveBeenCalledTimes(2);

    // A read that started before a write (e.g. the old nickname) must not come back as the fresh result.
    clearLeaderboardCache();
    let finishOld!: (value: unknown) => void;
    fake.getDocs.mockReturnValueOnce(new Promise((resolve) => (finishOld = resolve)));
    const old = loadLeaderboard();
    clearLeaderboardCache();
    finishOld({ docs: [stored("u1", { ...zahra, nickname: "Lama" })] });
    expect((await old).map((r) => r.nickname)).toEqual(["Lama"]);
    expect((await loadLeaderboard()).map((r) => r.nickname)).toEqual(["Zahra"]);
    expect(fake.getDocs).toHaveBeenCalledTimes(4);
  });

  it("does not cache a failure", async () => {
    fake.getDocs.mockRejectedValueOnce(new Error("offline"));
    await expect(loadLeaderboard()).rejects.toThrow("offline");
    await expect(loadLeaderboard()).resolves.toHaveLength(1);
    expect(fake.getDocs).toHaveBeenCalledTimes(2);
  });
});
