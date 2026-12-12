import { describe, expect, it } from "vitest";
import { isDaytime, resolveTheme, THEME_STORAGE_KEY } from "./resolve";

/** A Date at the given local wall-clock time. */
const at = (hours: number, minutes: number) => new Date(2026, 11, 13, hours, minutes);

describe("isDaytime", () => {
  it("is day from 04.30 through 17.59 local time", () => {
    expect(isDaytime(at(4, 29))).toBe(false);
    expect(isDaytime(at(4, 30))).toBe(true);
    expect(isDaytime(at(17, 59))).toBe(true);
    expect(isDaytime(at(18, 0))).toBe(false);
    expect(isDaytime(at(0, 0))).toBe(false);
  });
});

describe("resolveTheme", () => {
  it("uses the storage key from ARCHITECTURE §8", () => {
    expect(THEME_STORAGE_KEY).toBe("jariyah:theme");
  });

  it.each([
    [4, 29, { theme: "malam", variant: "night" }],
    [4, 30, { theme: "fajar", variant: "day" }],
    [17, 59, { theme: "fajar", variant: "day" }],
    [18, 0, { theme: "malam", variant: "night" }],
  ] as const)("auto at %i.%i follows the clock", (h, m, expected) => {
    expect(resolveTheme("auto", at(h, m))).toEqual(expected);
  });

  it("arcade picks its variant from the clock", () => {
    expect(resolveTheme("arcade", at(12, 0))).toEqual({ theme: "arcade", variant: "day" });
    expect(resolveTheme("arcade", at(23, 0))).toEqual({ theme: "arcade", variant: "night" });
  });

  it("fajar and malam ignore the clock", () => {
    expect(resolveTheme("fajar", at(23, 0))).toEqual({ theme: "fajar", variant: "day" });
    expect(resolveTheme("malam", at(12, 0))).toEqual({ theme: "malam", variant: "night" });
  });
});
