import { describe, expect, it } from "vitest";
import { EMPTY_STREAK } from "./streak";
import { toPlayerView } from "./player";

describe("toPlayerView", () => {
  it("returns an empty view when the doc does not exist", () => {
    expect(toPlayerView(undefined, true)).toEqual({
      completedIds: [],
      streak: EMPTY_STREAK,
      totalReadings: 0,
      isGuest: true,
    });
  });

  it("returns sorted completed ids from levels", () => {
    const view = toPlayerView({ levels: { "3": {}, "1": {} }, totalReadings: 70 }, false);
    expect(view.completedIds).toEqual([1, 3]);
    expect(view.totalReadings).toBe(70);
    expect(view.isGuest).toBe(false);
  });

  it("reads a valid streak", () => {
    const streak = { current: 2, best: 5, lastActiveDate: "2026-12-12", since: "2026-12-11" };
    expect(toPlayerView({ streak }, false).streak).toEqual(streak);
  });

  it("falls back to defaults for malformed fields", () => {
    const view = toPlayerView(
      { levels: "oops", totalReadings: "many", streak: { current: "x", best: -1, lastActiveDate: 5, since: null } },
      false,
    );
    expect(view.completedIds).toEqual([]);
    expect(view.totalReadings).toBe(0);
    expect(view.streak).toEqual(EMPTY_STREAK);
  });

  it("ignores non-numeric level keys", () => {
    expect(toPlayerView({ levels: { "2": {}, abc: {} } }, true).completedIds).toEqual([2]);
  });
});
