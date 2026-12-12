import { describe, expect, it } from "vitest";
import { canStartLevel, isUnlocked, TRIAL_MAX_LEVEL } from "./unlock";

describe("isUnlocked", () => {
  it("always unlocks level 1", () => {
    expect(isUnlocked(1, [])).toBe(true);
  });
  it("unlocks level N when N-1 is completed", () => {
    expect(isUnlocked(2, [1])).toBe(true);
    expect(isUnlocked(3, [1])).toBe(false);
  });
});

describe("canStartLevel", () => {
  it("exposes the trial limit", () => {
    expect(TRIAL_MAX_LEVEL).toBe(3);
  });
  it("allows level 1 for a fresh guest", () => {
    expect(canStartLevel(1, [], true)).toBe("ok");
  });
  it("blocks guests above the trial", () => {
    expect(canStartLevel(4, [1, 2, 3], true)).toBe("TRIAL_LIMIT");
  });
  it("allows registered users past the trial", () => {
    expect(canStartLevel(4, [1, 2, 3], false)).toBe("ok");
  });
  it("blocks locked levels", () => {
    expect(canStartLevel(3, [1], true)).toBe("LEVEL_LOCKED");
  });
  it("reports unknown levels", () => {
    expect(canStartLevel(21, [], false)).toBe("NOT_FOUND");
    expect(canStartLevel(0, [], false)).toBe("NOT_FOUND");
  });
  it("checks existence before trial limit", () => {
    expect(canStartLevel(21, [], true)).toBe("NOT_FOUND");
  });
  it("checks trial limit before lock", () => {
    expect(canStartLevel(5, [], true)).toBe("TRIAL_LIMIT");
  });
});
