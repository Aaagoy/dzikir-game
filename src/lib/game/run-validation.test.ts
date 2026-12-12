import { describe, expect, it } from "vitest";
import { getLevel } from "@/content/levels";
import { MAX_RUN_MS, minRunMs, validateRunDuration } from "./run-validation";

const START = new Date("2026-12-13T00:00:00Z");
const at = (ms: number) => new Date(START.getTime() + ms);

describe("minRunMs", () => {
  it("sums repeat x minMsPerRep for level 1", () => {
    const level = getLevel(1)!;
    expect(level.steps.reduce((n, s) => n + s.repeat, 0)).toBe(33);
    expect(minRunMs(level)).toBe(33 * level.steps[0].minMsPerRep);
  });
  it("counts segments instead of repeat for long recitations (level 5)", () => {
    expect(minRunMs(getLevel(5)!)).toBe(10 * 1500);
  });
});

describe("validateRunDuration", () => {
  const level = getLevel(1)!;
  const min = minRunMs(level);
  it("accepts exactly the minimum", () => {
    expect(validateRunDuration(level, START, at(min))).toBe("ok");
  });
  it("rejects 1 ms below the minimum", () => {
    expect(validateRunDuration(level, START, at(min - 1))).toBe("TOO_FAST");
  });
  it("accepts exactly the maximum", () => {
    expect(validateRunDuration(level, START, at(MAX_RUN_MS))).toBe("ok");
  });
  it("expires after the maximum", () => {
    expect(validateRunDuration(level, START, at(MAX_RUN_MS + 1))).toBe("EXPIRED");
  });
});
