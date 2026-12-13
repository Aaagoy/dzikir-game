import { describe, expect, it } from "vitest";
import { levelNodeStates } from "./level-nodes";
import { toPlayerView, type PlayerView } from "./player";
import { EMPTY_STREAK } from "./streak";

const player = (completedIds: number[], isGuest = true): PlayerView => ({
  ...toPlayerView(undefined, isGuest),
  completedIds,
  streak: EMPTY_STREAK,
  totalReadings: 0,
  isGuest,
});

describe("levelNodeStates", () => {
  it("a brand-new guest: Lv 1 current, Lv 2-3 locked, Lv 4+ trial-locked", () => {
    const s = levelNodeStates(player([]));
    expect(s.get(1)).toBe("current");
    expect(s.get(2)).toBe("locked");
    expect(s.get(3)).toBe("locked");
    expect(s.get(4)).toBe("trial-locked");
    expect(s.get(20)).toBe("trial-locked");
  });

  it("current is the lowest unlocked level not yet completed", () => {
    const s = levelNodeStates(player([1, 2], false));
    expect(s.get(1)).toBe("completed");
    expect(s.get(2)).toBe("completed");
    expect(s.get(3)).toBe("current");
    expect(s.get(4)).toBe("locked");
  });

  it("only one level is current; a later unlocked level is open", () => {
    // Lv 5 completed out of order (e.g. old data) unlocks Lv 6 while Lv 2 is still the lowest open level.
    const s = levelNodeStates(player([1, 5], false));
    expect(s.get(2)).toBe("current");
    expect(s.get(6)).toBe("open");
    expect([...s.values()].filter((v) => v === "current")).toHaveLength(1);
  });

  it("a guest who finished the trial has no current level", () => {
    const s = levelNodeStates(player([1, 2, 3]));
    expect([...s.values()]).not.toContain("current");
    expect(s.get(4)).toBe("trial-locked");
  });

  it("covers every level", () => {
    expect(levelNodeStates(player([])).size).toBe(20);
  });
});
