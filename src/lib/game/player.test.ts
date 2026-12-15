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
      nickname: null,
      avatar: null,
      hideFromLeaderboard: false,
      theme: "auto",
      nicknameChangedAt: null,
      avatarChangedAt: null,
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

  it("accepts a WebP or JPEG photo and drops anything else", () => {
    const jpeg = "data:image/jpeg;base64,/9j/4AAQ";
    const webp = "data:image/webp;base64,UklGRg==";
    expect(toPlayerView({ avatar: jpeg }, false).avatar).toBe(jpeg);
    expect(toPlayerView({ avatar: webp }, false).avatar).toBe(webp);
    expect(toPlayerView({ avatar: "data:image/png;base64,iVBORw0K" }, false).avatar).toBeNull();
    expect(toPlayerView({ avatar: "https://contoh.test/a.jpg" }, false).avatar).toBeNull();
  });

  it("reads the profile fields", () => {
    const changed = new Date("2026-12-10T03:00:00.000Z");
    const avatarAt = new Date("2026-12-11T03:00:00.000Z");
    const avatar = "data:image/webp;base64,UklGRg==";
    const view = toPlayerView(
      {
        nickname: "Hamba Allah",
        avatar,
        hideFromLeaderboard: true,
        theme: "malam",
        nicknameChangedAt: { toDate: () => changed },
        avatarChangedAt: avatarAt,
      },
      false,
    );
    expect(view).toMatchObject({
      nickname: "Hamba Allah",
      avatar,
      hideFromLeaderboard: true,
      theme: "malam",
      nicknameChangedAt: changed,
      avatarChangedAt: avatarAt,
    });
  });

  it("falls back to safe profile values for malformed fields", () => {
    const view = toPlayerView(
      {
        nickname: 42,
        avatar: "javascript:alert(1)",
        hideFromLeaderboard: "yes",
        theme: "neon",
        nicknameChangedAt: "2026-12-10",
        avatarChangedAt: { toDate: () => new Date("not a date") },
      },
      false,
    );
    expect(view).toMatchObject({
      nickname: null,
      avatar: null,
      hideFromLeaderboard: false,
      theme: "auto",
      nicknameChangedAt: null,
      avatarChangedAt: null,
    });
  });

  it("treats an empty nickname as no nickname", () => {
    expect(toPlayerView({ nickname: "" }, false).nickname).toBeNull();
  });
});
